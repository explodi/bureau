// What the window shows, read back and written to a video file.
#pragma once

#include <raylib.h>
#include <rlgl.h>

#include <algorithm>
#include <array>
#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <deque>
#include <memory>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <type_traits>
#include <utility>
#include <vector>

#ifdef _WIN32
#define popen _popen
#define pclose _pclose
#define DRIVER_GL __stdcall
constexpr const char* kPipe = "wb";
#else
#define DRIVER_GL
constexpr const char* kPipe = "w";
#endif

/** Frames a second. */
constexpr int kRate = 60;

using Bytes = std::vector<std::uint8_t>;

/** Reads what the window shows, from the bottom row up. A frame is asked for when it is
 * drawn and comes two frames later, so that the game does not wait for the GPU. */
class Reader {
 public:
  /** Asks for the frame just drawn; answers one asked for before, if it is due. */
  std::shared_ptr<const Bytes> ask(int width, int height) {
    if (!pixels_) load();
    size_ = std::size_t(width) * height * 4;
    const auto due = asked_ >= kBuffers ? take(asked_ % kBuffers) : nullptr;
    bind_(kPack, buffers_[asked_ % kBuffers]);
    data_(kPack, static_cast<std::ptrdiff_t>(size_), nullptr, 0x88E1 /* GL_STREAM_READ */);
    pixels_(0, 0, width, height, 0x1908 /* GL_RGBA */, 0x1401 /* GL_UNSIGNED_BYTE */, nullptr);
    bind_(kPack, 0);
    ++asked_;
    return due;
  }
  /** The frames asked for and not answered yet. */
  std::vector<std::shared_ptr<const Bytes>> rest() {
    std::vector<std::shared_ptr<const Bytes>> frames;
    for (int at = std::max(0, asked_ - kBuffers); at < asked_; ++at) {
      frames.push_back(take(at % kBuffers));
    }
    asked_ = 0;
    return frames;
  }

 private:
  static constexpr unsigned kPack = 0x88EB;  // GL_PIXEL_PACK_BUFFER
  static constexpr int kBuffers = 3;

  void load() {
    const auto find = [](auto& function, const char* name) {
      function = reinterpret_cast<std::remove_reference_t<decltype(function)>>(
          rlGetProcAddress(name));
    };
    find(pixels_, "glReadPixels");
    find(generate_, "glGenBuffers");
    find(bind_, "glBindBuffer");
    find(data_, "glBufferData");
    find(get_, "glGetBufferSubData");
    generate_(kBuffers, buffers_.data());
  }
  std::shared_ptr<const Bytes> take(int buffer) {
    auto bytes = std::make_shared<Bytes>(size_);
    bind_(kPack, buffers_[buffer]);
    get_(kPack, 0, static_cast<std::ptrdiff_t>(size_), bytes->data());
    bind_(kPack, 0);
    return bytes;
  }

  void(DRIVER_GL* pixels_)(int, int, int, int, unsigned, unsigned, void*) = nullptr;
  void(DRIVER_GL* generate_)(int, unsigned*) = nullptr;
  void(DRIVER_GL* bind_)(unsigned, unsigned) = nullptr;
  void(DRIVER_GL* data_)(unsigned, std::ptrdiff_t, const void*, unsigned) = nullptr;
  void(DRIVER_GL* get_)(unsigned, std::ptrdiff_t, std::ptrdiff_t, void*) = nullptr;
  std::array<unsigned, kBuffers> buffers_{};
  std::size_t size_ = 0;
  int asked_ = 0;
};

/** A film being written: raw frames, piped to ffmpeg by a thread of their own. */
class Film {
 public:
  Film(const std::string& path, int width, int height) : width(width), height(height) {
    std::ostringstream command;
    command << "ffmpeg -nostdin -loglevel error -y -f rawvideo -pixel_format rgba"
            << " -video_size " << width << "x" << height << " -framerate " << kRate
            << " -i - -vf vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv444p"
            << " -c:v libx264 -preset ultrafast -crf 4 -colorspace bt709"
            << " -color_primaries bt709 -color_trc bt709 -movflags +faststart"
            << " \"" << path << "\"";
    pipe_ = popen(command.str().c_str(), kPipe);
    writer_ = std::thread([this] { write(); });
  }
  ~Film() { finish(); }

  /** Shows `frame` for `times` frames of the film. */
  void add(std::shared_ptr<const Bytes> frame, int times) {
    std::unique_lock lock(mutex_);
    changed_.wait(lock, [this] { return frames_.size() < kWaiting; });
    for (; times > 0; --times) frames_.push_back(frame);
    changed_.notify_all();
  }
  /** Whether ffmpeg took it all. */
  bool finish() {
    if (!writer_.joinable()) return isWritten_;
    {
      const std::lock_guard lock(mutex_);
      isOver_ = true;
      changed_.notify_all();
    }
    writer_.join();
    isWritten_ = pipe_ && pclose(pipe_) == 0 && !hasFailed_;
    return isWritten_;
  }

  const int width, height;
  /** The number of the next frame, and how many so far repeat the one before. */
  int next = 0;
  int repeated = 0;
  /** For each frame that the Reader has yet to answer, how many times to show it. */
  std::deque<int> times;

 private:
  static constexpr std::size_t kWaiting = 60;

  void write() {
    for (;;) {
      std::shared_ptr<const Bytes> frame;
      {
        std::unique_lock lock(mutex_);
        changed_.wait(lock, [this] { return isOver_ || !frames_.empty(); });
        if (frames_.empty()) return;
        frame = std::move(frames_.front());
        frames_.pop_front();
        changed_.notify_all();
      }
      if (!pipe_ || hasFailed_) continue;
      hasFailed_ = std::fwrite(frame->data(), 1, frame->size(), pipe_) != frame->size();
    }
  }

  std::FILE* pipe_ = nullptr;
  bool hasFailed_ = false;
  bool isWritten_ = false;
  std::mutex mutex_;
  std::condition_variable changed_;
  std::deque<std::shared_ptr<const Bytes>> frames_;
  bool isOver_ = false;
  std::thread writer_;
};
