#include "bureau/ui.h"

#include <jsi/jsi.h>

#include <condition_variable>
#include <cstdio>
#include <deque>
#include <functional>
#include <mutex>
#include <random>
#include <string>
#include <string_view>
#include <thread>
#include <utility>
#include <vector>

#include "bureau/bridge.h"
#include "js/host.h"
#include "js/inspect.h"
#include "js/pointer_moves.h"
#include "js/view_bridge.h"
#include "view/view.h"

namespace bureau {

namespace jsi = facebook::jsi;
using bridge::define;
using bridge::numberArg;
using bridge::stringArg;
using bridge::jsString;

namespace {

class Bytes final : public jsi::MutableBuffer {
 public:
  explicit Bytes(std::string bytes) : bytes_(std::move(bytes)) {}
  size_t size() const override { return bytes_.size(); }
  uint8_t* data() override { return reinterpret_cast<uint8_t*>(bytes_.data()); }

 private:
  std::string bytes_;
};

std::string languageOf(const std::string& tag) {
  return tag.substr(0, tag.find_first_of("-_"));
}

/** The step a pointer event's task names when the UI's thread stalls. */
const char* pointerStep(PointerEvent::Kind kind) {
  using Kind = PointerEvent::Kind;
  switch (kind) {
    case Kind::Move:
      return "pointer move";
    case Kind::Down:
      return "pointer down";
    case Kind::Up:
      return "pointer up";
    case Kind::Cancel:
      return "pointer cancel";
    case Kind::Leave:
      return "pointer leave";
    case Kind::Wheel:
      return "pointer wheel";
  }
  return "pointer";
}

/** A call into React as a stalled turn names it: the handler and the nearest
 * named node it is on ("onPress #stats"), or the host's own listener and
 * its first word ("__surface up"). */
std::string callName(const View& view, int node, std::string_view handler,
                     const nlohmann::json& args) {
  const std::string name(handler);
  if (node > 0) {
    const std::string id = view.nameOf(node);
    return id.empty() ? name : name + " #" + id;
  }
  const bool worded = args.is_array() && !args.empty() && args[0].is_string();
  return worded ? name + " " + args[0].get<std::string>() : name;
}

}  // namespace

struct Ui::Impl {
  Options options;
  std::unique_ptr<View> view;
  std::unique_ptr<js::Inspector> inspector;

  mutable std::mutex mutex;
  /** Under the mutex, as other threads post through it. */
  std::unique_ptr<js::Host> host;
  std::deque<std::pair<Task, std::string>> held;
  bool stopped = false;
  float width = 0;
  float height = 0;
  float scale = 1;
  /** What the UI's thread hands the render thread between refreshes. */
  Frame mailbox;
  js::PointerMoves mouseMoves;

  /** The UI's thread's: animation time, when something holds it still. */
  std::optional<double> frozenClock;

  /** The client's own files (`assetText`, `assetBytes`), read on a thread of
   * their own and answered on the UI's: a disk that takes seconds over one
   * file holds that thread, not the interface. */
  std::mutex readsMutex;
  std::condition_variable readsQueued;
  std::deque<std::function<void()>> reads;
  bool readsStopped = false;
  std::thread reader;
  /** The callbacks those reads answer, for the runtime that asked: the UI's
   * thread's, and gone with that runtime. */
  std::shared_ptr<bridge::Pending> pendingReads;

  void readLater(std::function<void()> read) {
    std::lock_guard lock(readsMutex);
    if (readsStopped) return;
    reads.push_back(std::move(read));
    readsQueued.notify_one();
  }

  void readInTurn() {
    for (;;) {
      std::function<void()> read;
      {
        std::unique_lock lock(readsMutex);
        readsQueued.wait(lock,
                         [this] { return readsStopped || !reads.empty(); });
        if (readsStopped) return;
        read = std::move(reads.front());
        reads.pop_front();
      }
      read();
    }
  }

  /** Waits for the file being read, if any; the rest are never answered. */
  void stopReading() {
    {
      std::lock_guard lock(readsMutex);
      readsStopped = true;
      reads.clear();
      readsQueued.notify_one();
    }
    if (reader.joinable()) reader.join();
  }

  /** What the UI's thread is in the middle of, outermost first: it writes,
   * any thread reads. */
  mutable std::mutex doingMutex;
  mutable std::vector<std::string> doing;

  /** Names what the UI's thread does for as long as this lives. */
  struct Doing {
    Doing(const Impl* impl, std::string what) : impl_(impl) {
      std::lock_guard lock(impl_->doingMutex);
      impl_->doing.push_back(std::move(what));
    }
    ~Doing() {
      std::lock_guard lock(impl_->doingMutex);
      impl_->doing.pop_back();
    }
    Doing(const Doing&) = delete;
    Doing& operator=(const Doing&) = delete;

   private:
    const Impl* impl_;
  };

  void post(Task task, std::string tag) {
    std::lock_guard lock(mutex);
    if (stopped) return;
    if (!host) {
      held.emplace_back(std::move(task), std::move(tag));
      return;
    }
    host->post(std::move(task), std::move(tag));
  }

  /** After every turn: the view's new frame. */
  void publish(double nowMs) {
    bool changed;
    {
      const Doing frame(this, "view frame");
      changed = view->frame(frozenClock.value_or(nowMs));
    }
    const Doing publishing(this, "publish frame");
    std::string textInput = bridge::jsonText(view->textInput());
    const bool busy = changed ? view->windowBusy() : true;
    std::lock_guard lock(mutex);
    mailbox.textInput = std::move(textInput);
    if (!changed) return;
    mailbox.list = view->displayList();
    mailbox.busy = busy;
    for (auto& upload : view->takeUploads()) {
      mailbox.uploads.push_back(std::move(upload));
    }
    mailbox.pressable = view->pointerOverPress();
    mailbox.cursor = view->pointerCursor();
  }

  std::optional<std::string> readAsset(const std::string& path) const {
    const Doing reading(this, "read " + path);
    return options.readAsset ? options.readAsset(path) : std::nullopt;
  }

  using Arrived = void (View::*)(const std::string&, ImageStore::Bytes);

  /** The view's asks: a picture or a face file the game does not hold in
   * memory is read on the reading thread and handed to the view's `arrived`
   * on the UI's, so a disk that takes seconds over it holds that thread, not
   * the interface. */
  bool askFile(const std::string& path, Arrived arrived, const char* tag) {
    const bool held = !options.holdsAsset || options.holdsAsset(path);
    if (held) return false;
    readLater([this, path, arrived, tag] {
      auto bytes = options.readAsset ? options.readAsset(path) : std::nullopt;
      ImageStore::Bytes file;
      if (bytes) {
        file = std::make_shared<const std::vector<uint8_t>>(bytes->begin(),
                                                            bytes->end());
      }
      post([this, path, arrived,
            file](jsi::Runtime&) { (view.get()->*arrived)(path, file); },
           tag);
    });
    return true;
  }

  /** As the host reports what its own tasks throw (Host::Impl::report). */
  void reportHandler(const std::string& message) const {
    std::fprintf(stderr, "[js] %s\n", message.c_str());
    if (options.onError) options.onError(message);
  }

  void installNative(jsi::Runtime& js) {
    // A reload starts the tree again.
    view->clear();
    jsi::Object native(js);
    installViewBridge(js, native, *view);
    view->setDispatch([this, call = view->dispatch()](
                          int node, std::string_view handler,
                          const nlohmann::json& args) -> nlohmann::json {
      const Doing calling(this, callName(*view, node, handler, args));
      // The view is built without exceptions, so one that a handler throws
      // stops here: it is reported, and the view goes on as if unanswered.
      try {
        return call(node, handler, args);
      } catch (const jsi::JSError& caught) {
        reportHandler(caught.getMessage() + "\n" + caught.getStack());
      } catch (const std::exception& caught) {
        reportHandler(caught.what());
      }
      return nullptr;
    });
    installServices(js, native);
    if (options.install) options.install(js, native);
    js.global().setProperty(js, "__native", native);
  }

  /** What the kit's default platform (kit/native_platform.ts) needs of the
   * machine. */
  void installServices(jsi::Runtime& js, jsi::Object& native) {
    define(js, native, "log",
           [this](jsi::Runtime& runtime, const jsi::Value&,
                  const jsi::Value* args, size_t count) {
             const auto category = stringArg(runtime, args, count, 0);
             const auto message = stringArg(runtime, args, count, 1);
             std::fprintf(stderr, "[%s] %s\n", category.c_str(),
                          message.c_str());
             const bool wanted = category == "report" || category == "exception";
             if (wanted && options.onReport) options.onReport(category, message);
             return jsi::Value::undefined();
           });
    define(js, native, "randomBytes",
           [](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* args,
              size_t count) {
             static std::random_device device;
             const size_t length =
                 static_cast<size_t>(numberArg(args, count, 0, 0));
             jsi::Array array(runtime, length);
             for (size_t index = 0; index < length; ++index) {
               array.setValueAtIndex(
                   runtime, index,
                   jsi::Value(static_cast<int>(device() & 0xff)));
             }
             return jsi::Value(runtime, array);
           });
    define(js, native, "reload",
           [this](jsi::Runtime&, const jsi::Value&, const jsi::Value*, size_t) {
             std::lock_guard lock(mutex);
             if (host) host->requestReload();
             return jsi::Value::undefined();
           });
    define(js, native, "language",
           [this](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value*,
                  size_t) { return jsString(runtime, options.language); });
    define(js, native, "window",
           [this](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value*,
                  size_t) {
             std::lock_guard lock(mutex);
             jsi::Array array(runtime, 3);
             array.setValueAtIndex(runtime, 0, jsi::Value(width));
             array.setValueAtIndex(runtime, 1, jsi::Value(height));
             array.setValueAtIndex(runtime, 2, jsi::Value(scale));
             return jsi::Value(runtime, array);
           });
    pendingReads = std::make_shared<bridge::Pending>();
    defineRead(js, native, "assetText",
               [](jsi::Runtime& runtime, std::string bytes) {
                 return jsString(runtime, bytes);
               });
    defineRead(
        js, native, "assetBytes", [](jsi::Runtime& runtime, std::string bytes) {
          return jsi::Value(
              runtime, jsi::ArrayBuffer(
                           runtime, std::make_shared<Bytes>(std::move(bytes))));
        });
  }

  /** `name(path, done)`: reads the file off the UI's thread, then calls
   * `done` on it with the file as `valueOf` makes it, or null when there is
   * none. */
  void defineRead(jsi::Runtime& js, jsi::Object& native, const char* name,
                  jsi::Value (*valueOf)(jsi::Runtime&, std::string)) {
    define(
        js, native, name,
        [this, valueOf](jsi::Runtime& runtime, const jsi::Value&,
                        const jsi::Value* args, size_t count) {
          const bool answerable = count >= 2 && args[1].isObject() &&
                                  args[1].asObject(runtime).isFunction(runtime);
          if (!answerable) return jsi::Value::undefined();
          const int id =
              pendingReads->keep(args[1].asObject(runtime).asFunction(runtime));
          std::weak_ptr<bridge::Pending> asker = pendingReads;
          readLater([this, path = stringArg(runtime, args, count, 0), id, asker,
                     valueOf] {
            auto bytes =
                options.readAsset ? options.readAsset(path) : std::nullopt;
            post(
                [asker, id, valueOf,
                 bytes = std::move(bytes)](jsi::Runtime& js) mutable {
                  const auto state = asker.lock();
                  if (!state) return;
                  auto done = state->take(id);
                  if (!done) return;
                  done->call(js, bytes ? valueOf(js, std::move(*bytes))
                                       : jsi::Value::null());
                },
                "asset");
          });
          return jsi::Value::undefined();
        });
  }
};

Ui::Ui(Options options) : impl_(std::make_unique<Impl>()) {
  Impl* impl = impl_.get();
  impl->options = std::move(options);
  impl->frozenClock = impl->options.frozenClock;
  impl->width = impl->options.width;
  impl->height = impl->options.height;
  impl->scale = impl->options.scale > 0 ? impl->options.scale : 1;
  impl->view = std::make_unique<View>(
      [impl](const std::string& path)
          -> std::shared_ptr<const std::vector<uint8_t>> {
        const auto bytes = impl->readAsset(path);
        if (!bytes) return nullptr;
        return std::make_shared<const std::vector<uint8_t>>(bytes->begin(),
                                                            bytes->end());
      },
      [impl](const std::string& path) {
        return impl->askFile(path, &View::pictureArrived, "picture");
      },
      [impl](const std::string& path) {
        return impl->askFile(path, &View::faceArrived, "face");
      });
  impl->view->setAtlas(impl->options.atlasSize, impl->options.atlasPageBudget);
  impl->view->setMonochromeText(impl->options.monochromeText);
  impl->view->loadTokens(impl->options.tokens);
  impl->view->setViewport(impl->width, impl->height, impl->scale);
  impl->view->setLanguage(languageOf(impl->options.language));
  if (impl->options.surfacePointer)
    impl->view->setSurfaceListener(impl->options.surfacePointer);
  impl->view->setClipboard(impl->options.readClipboard,
                           impl->options.writeClipboard);
  impl->reader = std::thread([impl] { impl->readInTurn(); });
}

Ui::~Ui() { stop(); }

void Ui::start() {
  Impl* impl = impl_.get();
  js::Host::Options options;
  if (!impl->options.debugBundle.empty()) {
    impl->inspector = js::Inspector::fromEnvironment(impl->options.debugBundle);
  }
  if (impl->inspector) {
    options.debugger = true;
    options.sourceUrl = impl->inspector->sourceUrl();
  }
  options.realClock = true;
  options.onError = [impl](const std::string& message) {
    if (impl->options.onError) impl->options.onError(message);
  };
  options.install = [impl](jsi::Runtime& js) { impl->installNative(js); };
  options.uninstall = [impl](jsi::Runtime& js) {
    impl->view->setDispatch(nullptr);
    impl->pendingReads.reset();
    if (impl->options.uninstall) impl->options.uninstall(js);
  };
  options.afterTurn = [impl](jsi::Runtime& js, double nowMs) {
    if (impl->options.afterTurn) {
      const Impl::Doing hook(impl, "afterTurn hook");
      impl->options.afterTurn(js, nowMs);
    }
    impl->publish(nowMs);
  };
  auto host = std::make_unique<js::Host>(std::move(impl->options.bytecode),
                                         std::move(options));
  if (impl->inspector) impl->inspector->start(*host);
  std::lock_guard lock(impl->mutex);
  impl->host = std::move(host);
  for (auto& [task, tag] : impl->held) {
    impl->host->post(std::move(task), std::move(tag));
  }
  impl->held.clear();
}

void Ui::stop() {
  Impl* impl = impl_.get();
  {
    std::lock_guard lock(impl->mutex);
    if (impl->stopped) return;
    impl->stopped = true;
    impl->held.clear();
  }
  impl->stopReading();
  {
    std::lock_guard lock(impl->mutex);
    if (!impl->host) return;
  }
  // Queued tasks read host(), so they run while it still holds the engine.
  impl->host->invoke([](jsi::Runtime&) {}, "quit");
  impl->inspector.reset();
  std::unique_ptr<js::Host> host;
  {
    std::lock_guard lock(impl->mutex);
    host = std::move(impl->host);
  }
}

void Ui::post(Task task, std::string tag) {
  impl_->post(std::move(task), std::move(tag));
}

void Ui::invoke(Task task, std::string tag) {
  impl_->host->invoke(std::move(task), std::move(tag));
}

Ui::Frame Ui::takeFrame() {
  Frame frame;
  std::lock_guard lock(impl_->mutex);
  frame.list = std::move(impl_->mailbox.list);
  impl_->mailbox.list.reset();
  frame.uploads.swap(impl_->mailbox.uploads);
  frame.pressable = impl_->mailbox.pressable;
  frame.cursor = impl_->mailbox.cursor;
  frame.busy = impl_->mailbox.busy;
  frame.textInput = impl_->mailbox.textInput;
  return frame;
}

void Ui::refresh(double nowMs) { impl_->host->frame(nowMs); }

void Ui::resendAtlas() {
  Impl* impl = impl_.get();
  impl->post(
      [impl](jsi::Runtime&) {
        auto pages = impl->view->atlasPages();
        std::lock_guard lock(impl->mutex);
        for (auto& page : pages) impl->mailbox.uploads.push_back(std::move(page));
      },
      "atlas pages");
}

void Ui::pointer(const PointerEvent& event) {
  Impl* impl = impl_.get();
  // Fingers keep every move: a gesture reads each finger's path.
  const bool mouseMove = event.kind == PointerEvent::Kind::Move && !event.touch;
  if (!mouseMove) {
    impl->mouseMoves.seal();
    impl->post([impl, event](jsi::Runtime&) { impl->view->pointer(event); },
               pointerStep(event.kind));
    return;
  }
  if (!impl->mouseMoves.hold(event)) return;
  impl->post(
      [impl](jsi::Runtime&) { impl->view->pointer(impl->mouseMoves.take()); },
      pointerStep(event.kind));
}

void Ui::cancelPointers() {
  Impl* impl = impl_.get();
  impl->mouseMoves.seal();
  impl->post([impl](jsi::Runtime&) { impl->view->cancelPointers(); },
             "cancel pointers");
}

void Ui::key(const KeyEvent& event) {
  Impl* impl = impl_.get();
  impl->mouseMoves.seal();
  impl->post([impl, event](jsi::Runtime&) { impl->view->key(event); },
             event.down ? "key down" : "key up");
}

void Ui::typed(std::string text) {
  Impl* impl = impl_.get();
  impl->mouseMoves.seal();
  impl->post([impl, text = std::move(text)](
                 jsi::Runtime&) { impl->view->typed(text); },
             "typed text");
}

void Ui::compose(std::string text) {
  Impl* impl = impl_.get();
  impl->post([impl, text = std::move(text)](
                 jsi::Runtime&) { impl->view->compose(text); },
             "composed text");
}

void Ui::edit(nlohmann::json edit) {
  Impl* impl = impl_.get();
  impl->mouseMoves.seal();
  impl->post([impl, edit = std::move(edit)](
                 jsi::Runtime&) { impl->view->editText(edit); },
             "text edit");
}

void Ui::resize(float width, float height, float scale) {
  Impl* impl = impl_.get();
  {
    std::lock_guard lock(impl->mutex);
    impl->width = width;
    impl->height = height;
    impl->scale = scale;
  }
  impl->post(
      [impl, width, height, scale](jsi::Runtime&) {
        impl->view->setViewport(width, height, scale);
      },
      "resize");
}

void Ui::setInsets(float top, float right, float bottom, float left,
                   float keyboardHeight) {
  Impl* impl = impl_.get();
  impl->post(
      [=](jsi::Runtime&) {
        impl->view->setInsets(top, right, bottom, left, keyboardHeight);
      },
      "insets");
}

void Ui::setDivision(float x, float y, float width, float height,
                     std::string axis) {
  Impl* impl = impl_.get();
  impl->post(
      [impl, x, y, width, height, axis = std::move(axis)](jsi::Runtime&) {
        impl->view->setDivision(x, y, width, height, axis);
      },
      "division");
}

void Ui::setReducedMotion(bool reduced) {
  Impl* impl = impl_.get();
  impl->post(
      [impl, reduced](jsi::Runtime&) { impl->view->setReducedMotion(reduced); },
      "reduced motion");
}

void Ui::gamepads(std::string json) {
  impl_->post(
      [json = std::move(json)](jsi::Runtime& js) {
        const auto deliver = js.global().getProperty(js, "__nativeGamepads");
        if (!deliver.isObject()) return;
        deliver.asObject(js).asFunction(js).call(
            js, jsi::String::createFromUtf8(js, json));
      },
      "gamepads");
}

void Ui::setProjection(const std::array<double, 16>& matrix) {
  Impl* impl = impl_.get();
  impl->post(
      [impl, matrix](jsi::Runtime&) { impl->view->setProjection(matrix); },
      "projection");
}

void Ui::setClock(std::optional<double> ms, double nowMs) {
  Impl* impl = impl_.get();
  impl->host->invoke([impl, ms, nowMs](jsi::Runtime&) {
    impl->frozenClock = ms;
    impl->publish(nowMs);
  });
}

void Ui::reload(std::vector<std::uint8_t> bytecode, std::string tokens) {
  Impl* impl = impl_.get();
  std::lock_guard lock(impl->mutex);
  if (impl->stopped || !impl->host) return;
  if (!tokens.empty()) {
    impl->host->post([impl, tokens = std::move(tokens)](jsi::Runtime&) {
      impl->view->loadTokens(tokens);
    });
  }
  impl->host->reloadBundle(std::move(bytecode));
}

View& Ui::view() { return *impl_->view; }

js::Host* Ui::host() const {
  std::lock_guard lock(impl_->mutex);
  return impl_->host.get();
}

std::string Ui::doing() const {
  std::lock_guard lock(impl_->doingMutex);
  std::string joined;
  for (const auto& what : impl_->doing) {
    if (!joined.empty()) joined += " > ";
    joined += what;
  }
  return joined;
}

}  // namespace bureau
