# Liquid Assets (examples/liquid_assets) played by a script, for the film on the home page
# and for tests. The game's own sources are built as they stand, but the functions of
# raylib and its GLFW named below lead to driver.cpp, which says what a script may do:
#
#   cmake -S site/film -B build/film -G Ninja -DBUREAU_INSPECTOR=ON
#   cmake --build build/film
#   deno run -A examples/liquid_assets/ui/dev.ts build/film < script.txt
cmake_minimum_required(VERSION 3.26)
project(liquid_assets_film LANGUAGES C CXX)

add_subdirectory(../../examples/liquid_assets liquid_assets)
target_sources(liquid_assets PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/driver.cpp")

set(driven
  InitWindow CloseWindow WindowShouldClose EndDrawing GetTime GetFrameTime GetRandomValue
  GetMousePosition IsCursorOnScreen glfwSetMouseButtonCallback glfwSetScrollCallback
  SetMouseCursor
  IsKeyDown IsKeyPressed IsKeyPressedRepeat IsKeyReleased GetCharPressed GetKeyName
  GetClipboardText SetClipboardText)
list(TRANSFORM driven REPLACE "(.+)" "\\1=Driven\\1")
set_property(SOURCE
    ../../examples/liquid_assets/src/main.cpp ../../examples/liquid_assets/src/input.cpp
  TARGET_DIRECTORY liquid_assets
  PROPERTY COMPILE_DEFINITIONS "${driven}")
