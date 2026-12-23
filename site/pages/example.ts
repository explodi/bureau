/**
 * The example game's own code (examples/liquid_assets/), as the home page shows
 * it: one file whole, and the loop with some of its lines left out.
 */

export function exampleSource(file: string): string {
  return Deno.readTextFileSync(
    new URL(`../../examples/liquid_assets/${file}`, import.meta.url),
  );
}

export const PRICE = exampleSource("ui/Price.tsx").trimEnd();

/** Lines of src/main.cpp in their order. example.test.ts fails when one of
 * them is no longer there. */
export const LOOP = `bureau::Ui ui(std::move(options));
ui.start();
bureau::OpenGlBackend backend(rlGetProcAddress);
std::shared_ptr<const bureau::DisplayList> list;

while (!WindowShouldClose()) {
  input.send(ui);
  bridge.takeOrders();
  company.advance(std::min(GetFrameTime(), 0.1f));
  bridge.tell(ui);

  bureau::Ui::Frame frame = ui.takeFrame();
  backend.upload(frame.uploads);
  if (frame.list) list = std::move(frame.list);

  BeginDrawing();
  town.draw(company, lit, GetTime());
  rlDrawRenderBatchActive();
  if (list) backend.draw(*list, GetRenderWidth(), GetRenderHeight());
  EndDrawing();
  ui.refresh(GetTime() * 1000);
}`;
