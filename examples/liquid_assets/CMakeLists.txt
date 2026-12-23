cmake_minimum_required(VERSION 3.26)
project(liquid_assets LANGUAGES C CXX)
if(APPLE)
  # For raylib's window, and for Bureau's Metal backend, which this game leaves unbuilt.
  enable_language(OBJC)
  enable_language(OBJCXX)
endif()

# This game lives in Bureau's repository. Yours would keep a copy of Bureau, and say
# third_party/bureau here. A developer's build adds Bureau's -DBUREAU_INSPECTOR=ON.
set(BUREAU_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../.." CACHE PATH "Bureau's folder")

if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release)
endif()
# Hermes is built for Windows' release runtime, so everything here is, in Debug as well.
set(CMAKE_MSVC_RUNTIME_LIBRARY MultiThreadedDLL)

include(FetchContent)
FetchContent_Declare(raylib   # 6.0
  URL https://github.com/raysan5/raylib/archive/dbc56a87da87d973a9c5baa4e7438a9d20121d28.tar.gz)
FetchContent_MakeAvailable(raylib)

add_subdirectory("${BUREAU_DIR}" bureau EXCLUDE_FROM_ALL)
if(NOT TARGET bureau_js)
  message(FATAL_ERROR "Bureau has no Hermes yet: run `deno task hermes` in ${BUREAU_DIR}")
endif()

if(MSVC)
  add_compile_options(/utf-8)
endif()

add_executable(liquid_assets
  src/main.cpp src/bridge.cpp src/company.cpp src/input.cpp src/town.cpp)
target_compile_features(liquid_assets PRIVATE cxx_std_20)
target_link_libraries(liquid_assets PRIVATE bureau_js bureau_opengl raylib)
target_include_directories(liquid_assets PRIVATE   # for src/input.cpp
  "${raylib_SOURCE_DIR}/src/external/glfw/include")
if(MSVC AND NOT BUREAU_INSPECTOR)
  # A player's game opens no console.
  target_link_options(liquid_assets PRIVATE /SUBSYSTEM:WINDOWS /ENTRY:mainCRTStartup)
endif()

# The program and its assets share a folder, where ui/dev.ts or build.ts adds the
# interface: all a player needs. On a Mac, Hermes is a framework, and lies there too.
set(game "${CMAKE_BINARY_DIR}/game")
set_target_properties(liquid_assets PROPERTIES
  # As a generator expression, so that Visual Studio adds no folder for the configuration.
  RUNTIME_OUTPUT_DIRECTORY "$<1:${game}>")
add_custom_target(liquid_assets_files ALL
  COMMAND ${CMAKE_COMMAND} -E copy_directory_if_different
    "${BUREAU_DIR}/assets" "${CMAKE_CURRENT_SOURCE_DIR}/assets" "${game}/assets"
  COMMENT "Copying the game's assets and Bureau's")
if(APPLE)
  set_target_properties(liquid_assets PROPERTIES BUILD_RPATH "@executable_path")
  add_custom_command(TARGET liquid_assets_files POST_BUILD COMMAND ditto
    "${BUREAU_HERMES_FRAMEWORKS}/hermesvm.framework" "${game}/hermesvm.framework")
endif()
if(MSVC)
  # Windows itself has no copy of the C++ runtime.
  set(CMAKE_INSTALL_SYSTEM_RUNTIME_LIBS_SKIP TRUE)
  include(InstallRequiredSystemLibraries)
  add_custom_command(TARGET liquid_assets_files POST_BUILD COMMAND ${CMAKE_COMMAND}
    -E copy_if_different ${CMAKE_INSTALL_SYSTEM_RUNTIME_LIBS} "${game}")
endif()

enable_testing()
add_executable(company_test src/company_test.cpp src/company.cpp)
target_compile_features(company_test PRIVATE cxx_std_20)
target_include_directories(company_test PRIVATE "${BUREAU_DIR}/third_party")  # doctest
add_test(NAME company_test COMMAND company_test)
