// The website's pictures, drawn by Bureau itself: each specimen of the gallery
// bundle runs in a Ui of its own, its display list goes through the Metal
// backend into a texture no window shows, and the box the specimen fills is
// cropped out and written as a PNG.
//
//   bureau_specimens <bundle.hbc> <tokens.json> <assets> <specimens.json> <out>
//
// specimens.json (site/specimens/specimen.ts, by `deno task site:pictures`)
// is a list of {id, language, scale, width, height, hover, at, frames, frameMs,
// xray}: the window the specimen lays out in, the node the pointer rests on,
// where the frozen clock stands for the first picture (past an entrance's
// animation), and for an animation the frames, `frameMs` apart: each as
// <id>.<n>.png, and all of them as one animated PNG, <id>.png. An x-rayed specimen also writes <id>-quads.png, the
// same frame's quads drawn as outlines, and <id>-quads.json, how many.
#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>
#import <Metal/Metal.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

#include <jsi/jsi.h>
#include <nlohmann/json.hpp>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <iterator>
#include <optional>
#include <string>
#include <thread>
#include <vector>

#include "bureau/backends/metal.h"
#include "bureau/ui.h"
#include "view/view.h"

namespace {

namespace jsi = facebook::jsi;
using Clock = std::chrono::steady_clock;

std::optional<std::string> readFile(const std::string& path) {
  std::ifstream file(path, std::ios::binary);
  if (!file.good()) return std::nullopt;
  return std::string(std::istreambuf_iterator<char>{file}, {});
}

struct Specimen {
  std::string id;
  std::string language = "en";
  float scale = 2;
  float width = 1200;
  float height = 900;
  std::string hover;
  double at = 0;
  int frames = 1;
  double frameMs = 100;
  bool xray = false;
};

/** The GPU half: a target as large as the window, and the backend over it. */
struct Target {
  id<MTLDevice> device;
  id<MTLCommandQueue> queue;
  id<MTLTexture> texture;
  int width = 0;
  int height = 0;

  Target(id<MTLDevice> device, int width, int height)
      : device(device), width(width), height(height) {
    queue = [device newCommandQueue];
    MTLTextureDescriptor* descriptor = [MTLTextureDescriptor
        texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm
                                     width:width
                                    height:height
                                 mipmapped:NO];
    descriptor.usage = MTLTextureUsageRenderTarget;
    descriptor.storageMode = MTLStorageModeShared;
    texture = [device newTextureWithDescriptor:descriptor];
  }

  /** Premultiplied RGBA, top row first. */
  std::vector<std::uint8_t> draw(bureau::MetalBackend& backend,
                                 const bureau::DisplayList& list) {
    id<MTLCommandBuffer> commands = [queue commandBuffer];
    MTLRenderPassDescriptor* pass = [MTLRenderPassDescriptor renderPassDescriptor];
    pass.colorAttachments[0].texture = texture;
    pass.colorAttachments[0].loadAction = MTLLoadActionClear;
    pass.colorAttachments[0].storeAction = MTLStoreActionStore;
    pass.colorAttachments[0].clearColor = MTLClearColorMake(0, 0, 0, 0);
    id<MTLRenderCommandEncoder> encoder =
        [commands renderCommandEncoderWithDescriptor:pass];
    backend.draw(list, (__bridge void*)encoder, width, height);
    [encoder endEncoding];
    [commands commit];
    [commands waitUntilCompleted];
    std::vector<std::uint8_t> pixels(static_cast<size_t>(width) * height * 4);
    [texture getBytes:pixels.data()
          bytesPerRow:width * 4
           fromRegion:MTLRegionMake2D(0, 0, width, height)
          mipmapLevel:0];
    return pixels;
  }
};

/** Whether two display lists draw the same: a running animation on a frozen
 * clock hands over a new list each frame with nothing in it changed. */
bool same(const bureau::DisplayList& a, const bureau::DisplayList& b) {
  if (a.width != b.width || a.height != b.height ||
      a.quads.size() != b.quads.size() || a.clips.size() != b.clips.size()) {
    return false;
  }
  for (size_t i = 0; i < a.clips.size(); ++i) {
    const auto& p = a.clips[i];
    const auto& q = b.clips[i];
    if (p.x != q.x || p.y != q.y || p.width != q.width || p.height != q.height) {
      return false;
    }
  }
  for (size_t i = 0; i < a.quads.size(); ++i) {
    const auto& p = a.quads[i];
    const auto& q = b.quads[i];
    if (p.x0 != q.x0 || p.y0 != q.y0 || p.x1 != q.x1 || p.y1 != q.y1 ||
        p.u0 != q.u0 || p.v0 != q.v0 || p.u1 != q.u1 || p.v1 != q.v1 ||
        p.r != q.r || p.g != q.g || p.b != q.b || p.a != q.a ||
        p.mode != q.mode || p.page != q.page || p.stipple != q.stipple ||
        p.smooth != q.smooth || p.clip != q.clip || p.angle != q.angle ||
        p.originX != q.originX || p.originY != q.originY) {
      return false;
    }
  }
  return true;
}

/** One specimen's Ui, fed frames until it stops changing. */
struct Run {
  std::unique_ptr<bureau::Ui> ui;
  std::unique_ptr<bureau::MetalBackend> backend;
  std::shared_ptr<const bureau::DisplayList> list;
  std::string error;
  double clock = 0;

  /** Takes frames until none has changed for `quietMs`, or `limitMs` passes. */
  bool settle(double quietMs = 250, double limitMs = 15000) {
    const auto started = Clock::now();
    auto lastChange = started;
    bool busy = true;
    while (true) {
      auto frame = ui->takeFrame();
      if (!frame.uploads.empty()) {
        backend->upload(frame.uploads);
        lastChange = Clock::now();
      }
      if (frame.list) {
        if (!list || !same(*list, *frame.list)) lastChange = Clock::now();
        list = std::move(frame.list);
      }
      busy = frame.busy;
      const auto now = Clock::now();
      ui->refresh(std::chrono::duration<double, std::milli>(now - started).count());
      const double quiet =
          std::chrono::duration<double, std::milli>(now - lastChange).count();
      const double elapsed =
          std::chrono::duration<double, std::milli>(now - started).count();
      if (!error.empty()) return false;
      // A window that says it is busy (a save underway) on a frozen clock
      // holds still too; it gets a second to show it has.
      if (list && quiet >= (busy ? std::max(quietMs, 1000.0) : quietMs)) {
        return true;
      }
      if (elapsed > limitMs) return list != nullptr;
      std::this_thread::sleep_for(std::chrono::milliseconds(4));
    }
  }

  std::optional<bureau::UiRect> rectOf(const std::string& node) {
    std::optional<bureau::UiRect> rect;
    ui->invoke([&](jsi::Runtime&) {
      const int found = ui->view().find(node);
      if (found >= 0) rect = ui->view().measure(found);
    });
    return rect;
  }
};

/** A crop of premultiplied RGBA pixels, as an image ImageIO can write. */
struct Crop {
  std::vector<std::uint8_t> bytes;
  CGImageRef image = nullptr;

  Crop(const std::vector<std::uint8_t>& pixels, int stride, int x, int y,
       int width, int height)
      : bytes(static_cast<size_t>(width) * height * 4) {
    for (int row = 0; row < height; ++row) {
      std::memcpy(&bytes[static_cast<size_t>(row) * width * 4],
                  &pixels[(static_cast<size_t>(y + row) * stride + x) * 4],
                  static_cast<size_t>(width) * 4);
    }
    CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGDataProviderRef provider =
        CGDataProviderCreateWithData(nullptr, bytes.data(), bytes.size(), nullptr);
    image = CGImageCreate(width, height, 8, 32, width * 4, space,
                          static_cast<CGBitmapInfo>(kCGImageAlphaPremultipliedLast),
                          provider, nullptr, false, kCGRenderingIntentDefault);
    CGDataProviderRelease(provider);
    CGColorSpaceRelease(space);
  }
  ~Crop() { CGImageRelease(image); }
  Crop(const Crop&) = delete;
  Crop& operator=(const Crop&) = delete;
};

/** One PNG, or with `delayMs` an animated PNG that loops forever. */
bool writePng(const std::string& path, const std::vector<const Crop*>& frames,
              double delayMs = 0) {
  NSURL* url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:path.c_str()]];
  CGImageDestinationRef destination = CGImageDestinationCreateWithURL(
      (__bridge CFURLRef)url, (__bridge CFStringRef)UTTypePNG.identifier,
      frames.size(), nullptr);
  if (!destination) return false;
  if (frames.size() > 1) {
    NSDictionary* looping = @{
      (__bridge NSString*)kCGImagePropertyPNGDictionary :
          @{(__bridge NSString*)kCGImagePropertyAPNGLoopCount : @0}
    };
    CGImageDestinationSetProperties(destination, (__bridge CFDictionaryRef)looping);
  }
  NSDictionary* timing = @{
    (__bridge NSString*)kCGImagePropertyPNGDictionary :
        @{(__bridge NSString*)kCGImagePropertyAPNGDelayTime : @(delayMs / 1000)}
  };
  for (const Crop* frame : frames) {
    CGImageDestinationAddImage(
        destination, frame->image,
        frames.size() > 1 ? (__bridge CFDictionaryRef)timing : nullptr);
  }
  const bool written = CGImageDestinationFinalize(destination);
  CFRelease(destination);
  return written;
}

/**
 * The frame's skeleton: every quad drawn as its outline, `line` device pixels
 * wide, on a dark ground, coloured by what it reads. Glyphs and tinted
 * pictures (Mask) keep their own shapes, so the words stay readable.
 */
bureau::DisplayList xray(const bureau::DisplayList& list, float line) {
  bureau::DisplayList out;
  out.width = list.width;
  out.height = list.height;
  out.clips = list.clips;
  out.version = list.version;
  const bureau::Quad* white = nullptr;
  for (const auto& quad : list.quads) {
    if (quad.mode == bureau::QuadMode::Fill) {
      white = &quad;
      break;
    }
  }
  if (!white) return out;
  auto fill = [&](const bureau::Quad& like, float x0, float y0, float x1,
                  float y1, std::uint8_t r, std::uint8_t g, std::uint8_t b,
                  std::uint8_t a) {
    bureau::Quad quad = *white;
    quad.x0 = x0;
    quad.y0 = y0;
    quad.x1 = x1;
    quad.y1 = y1;
    quad.r = r;
    quad.g = g;
    quad.b = b;
    quad.a = a;
    quad.stipple = 0;
    quad.smooth = false;
    quad.clip = like.clip;
    quad.angle = like.angle;
    quad.originX = like.originX;
    quad.originY = like.originY;
    out.quads.push_back(quad);
  };
  bureau::Quad ground = *white;
  ground.clip = 0;
  ground.angle = 0;
  // DB32's valhalla, the site's night.
  fill(ground, 0, 0, static_cast<float>(list.width),
       static_cast<float>(list.height), 0x22, 0x20, 0x34, 0xff);
  for (const auto& quad : list.quads) {
    if (quad.mode == bureau::QuadMode::Mask) {
      bureau::Quad glyph = quad;
      // DB32's yellow.
      glyph.r = 0xfb;
      glyph.g = 0xf2;
      glyph.b = 0x36;
      glyph.a = 0xff;
      glyph.stipple = 0;
      out.quads.push_back(glyph);
      continue;
    }
    // Pictures in DB32's pink, fills in its sky.
    const bool picture = quad.mode == bureau::QuadMode::Picture;
    const std::uint8_t r = picture ? 0xd7 : 0x5f;
    const std::uint8_t g = picture ? 0x7b : 0xcd;
    const std::uint8_t b = picture ? 0xba : 0xe4;
    const float x0 = std::min(quad.x0, quad.x1);
    const float x1 = std::max(quad.x0, quad.x1);
    const float y0 = std::min(quad.y0, quad.y1);
    const float y1 = std::max(quad.y0, quad.y1);
    if (x1 - x0 <= line * 2 || y1 - y0 <= line * 2) {
      fill(quad, x0, y0, x1, y1, r, g, b, 0xff);
      continue;
    }
    fill(quad, x0, y0, x1, y0 + line, r, g, b, 0xff);
    fill(quad, x0, y1 - line, x1, y1, r, g, b, 0xff);
    fill(quad, x0, y0 + line, x0 + line, y1 - line, r, g, b, 0xff);
    fill(quad, x1 - line, y0 + line, x1, y1 - line, r, g, b, 0xff);
  }
  return out;
}

}  // namespace

int main(int argc, char** argv) {
  @autoreleasepool {
    if (argc != 6) {
      std::fprintf(stderr,
                   "bureau_specimens <bundle.hbc> <tokens.json> <assets> "
                   "<specimens.json> <out>\n");
      return 2;
    }
    const auto bytecode = readFile(argv[1]);
    const auto tokens = readFile(argv[2]);
    const std::string assets = argv[3];
    const auto manifest = readFile(argv[4]);
    const std::string out = argv[5];
    if (!bytecode || !tokens || !manifest) {
      std::fprintf(stderr, "bureau_specimens: a file it needs is missing\n");
      return 2;
    }
    id<MTLDevice> device = MTLCreateSystemDefaultDevice();
    if (!device) {
      std::fprintf(stderr, "bureau_specimens: no Metal device\n");
      return 1;
    }

    std::vector<Specimen> specimens;
    for (const auto& entry : nlohmann::json::parse(*manifest)) {
      Specimen specimen;
      specimen.id = entry.at("id").get<std::string>();
      specimen.language = entry.value("language", specimen.language);
      specimen.scale = entry.value("scale", specimen.scale);
      specimen.width = entry.value("width", specimen.width);
      specimen.height = entry.value("height", specimen.height);
      specimen.hover = entry.value("hover", specimen.hover);
      specimen.at = entry.value("at", specimen.at);
      specimen.xray = entry.value("xray", specimen.xray);
      specimen.frames = entry.value("frames", specimen.frames);
      specimen.frameMs = entry.value("frameMs", specimen.frameMs);
      specimens.push_back(std::move(specimen));
    }

    int failed = 0;
    for (const Specimen& specimen : specimens) {
      Run run;
      bureau::Ui::Options options;
      options.bytecode.assign(bytecode->begin(), bytecode->end());
      options.tokens = *tokens;
      options.readAsset = [assets](const std::string& path) {
        return readFile(assets + path);
      };
      options.width = specimen.width;
      options.height = specimen.height;
      options.scale = specimen.scale;
      options.language = specimen.language;
      options.frozenClock = 0;
      options.onError = [&run](const std::string& message) { run.error = message; };
      options.onReport = [&specimen](const std::string& category,
                                     const std::string& message) {
        std::fprintf(stderr, "%s: %s: %s\n", specimen.id.c_str(),
                     category.c_str(), message.c_str());
      };
      const std::string id = specimen.id;
      options.install = [id](jsi::Runtime& js, jsi::Object& native) {
        native.setProperty(js, "specimen", jsi::String::createFromUtf8(js, id));
      };
      run.backend = std::make_unique<bureau::MetalBackend>(
          (__bridge void*)device, MTLPixelFormatRGBA8Unorm);
      run.ui = std::make_unique<bureau::Ui>(std::move(options));
      run.ui->start();

      const int pixelWidth = static_cast<int>(std::lround(specimen.width * specimen.scale));
      const int pixelHeight = static_cast<int>(std::lround(specimen.height * specimen.scale));
      Target target(device, pixelWidth, pixelHeight);

      bool settled = run.settle();
      if (settled && !specimen.hover.empty()) {
        if (const auto rect = run.rectOf(specimen.hover)) {
          bureau::PointerEvent event;
          event.kind = bureau::PointerEvent::Kind::Move;
          event.x = rect->x + rect->width / 2;
          event.y = rect->y + rect->height / 2;
          run.ui->pointer(event);
          settled = run.settle();
        } else {
          std::fprintf(stderr, "%s: no node \"%s\" to hover\n", id.c_str(),
                       specimen.hover.c_str());
        }
      }
      const auto rect = settled ? run.rectOf("specimen") : std::nullopt;
      if (!settled || !rect || !run.list) {
        std::fprintf(stderr, "%s: %s\n", id.c_str(),
                     run.error.empty() ? "drew nothing" : run.error.c_str());
        ++failed;
        run.ui->stop();
        continue;
      }
      const float scale = specimen.scale;
      const int x = std::max(0, static_cast<int>(std::floor(rect->x * scale)));
      const int y = std::max(0, static_cast<int>(std::floor(rect->y * scale)));
      const int width = std::min(pixelWidth - x,
                                 static_cast<int>(std::ceil(rect->width * scale)));
      const int height = std::min(pixelHeight - y,
                                  static_cast<int>(std::ceil(rect->height * scale)));
      if (specimen.at > 0) {
        run.clock = specimen.at;
        run.ui->setClock(run.clock, run.clock);
        run.settle(60);
      }
      std::vector<std::unique_ptr<Crop>> crops;
      for (int frame = 0; frame < specimen.frames; ++frame) {
        if (frame > 0) {
          run.clock += specimen.frameMs;
          run.ui->setClock(run.clock, run.clock);
          run.settle(60);
        }
        crops.push_back(std::make_unique<Crop>(
            target.draw(*run.backend, *run.list), pixelWidth, x, y, width,
            height));
      }
      std::vector<const Crop*> all;
      for (const auto& crop : crops) all.push_back(crop.get());
      bool written = writePng(out + "/" + id + ".png", all, specimen.frameMs);
      for (size_t frame = 0; specimen.frames > 1 && frame < crops.size(); ++frame) {
        written = written && writePng(out + "/" + id + "." +
                                          std::to_string(frame) + ".png",
                                      {crops[frame].get()});
      }
      if (written && specimen.xray) {
        const bureau::DisplayList skeleton = xray(*run.list, scale);
        const Crop crop(target.draw(*run.backend, skeleton), pixelWidth, x, y,
                        width, height);
        written = writePng(out + "/" + id + "-quads.png", {&crop});
        std::ofstream counts(out + "/" + id + "-quads.json");
        counts << nlohmann::json{{"quads", run.list->quads.size()},
                                 {"clips", run.list->clips.size()}}
                      .dump()
               << "\n";
      }
      if (!written) {
        std::fprintf(stderr, "%s: could not write its picture\n", id.c_str());
        ++failed;
      }
      std::printf("%s %dx%d\n", id.c_str(), width, height);
      run.ui->stop();
    }
    return failed == 0 ? 0 : 1;
  }
}
