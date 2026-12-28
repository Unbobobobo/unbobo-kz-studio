'use strict';

// These lists are the execution order for the existing single-page editor.
// The order within the core, workbench and CSS lists affects the output.
const inFolder = (folder, files) => Object.freeze(files.map(file => folder + '/' + file));

const core = inFolder('web/core', [
  'commands168.js', 'wish.js', 'geometry.js', 'kit.js', 'rock.js',
  'plate.js', 'lidu_materials.js', 'engine.js', 'formats.js', 'obj.js',
  'model.js', 'sample.js', 'geometry_tools.js', 'strafe.js', 'advanced.js',
  'transform170.js', 'vertex107.js', 'carve.js', 'native.js', 'assets.js',
  'scene.js', 'jump.js', 'diagnostics.js', 'archive.js', 'publish.js',
  'plan_geometry.js', 'spatial_index.js', 'spatial.js', 'landscape.js', 'landscape_text.js',
  'refine.js', 'refine_plan.js', 'vision.js', 'texlab.js', 'texset.js',
  'rockify.js', 'solid110.js', 'modeltext110.js', 'snap110.js', 'surface112.js',
  'polygon113.js', 'cut113.js', 'path114.js', 'paint114.js', 'kz115.js',
  'kz16.js', 'kzcheck115.js', 'cliff12.js', 'architecture12.js', 'construction12.js',
  'play13.js', 'model_light169.js', 'light13.js', 'dimension14.js', 'macro14.js',
  'quick14.js', 'clip16.js', 'workbench16.js', 'sky16.js', 'route15.js',
  'lamp15.js', 'lighting15.js',
]);

const workbenchPlugins = inFolder('web/ui', [
  'providers_ui.js', 'advanced_ui.js', 'assets_ui.js', 'resource16_ui.js', 'scene_ui.js',
  'repeat112_ui.js', 'vertex107_ui.js', 'carve_ui.js', 'cut107_ui.js', 'jump_ui.js',
  'backup_ui.js', 'build_ui.js', 'rockify_ui.js', 'model110_ui.js', 'snap110_ui.js',
  'push110_ui.js', 'surface112_ui.js', 'polygon113_ui.js', 'vertex113_ui.js', 'cut113_ui.js',
  'paint114_ui.js', 'path114_ui.js', 'kzpick115_ui.js', 'direct113_ui.js', 'kz115_ui.js',
  'tools_ui.js', 'spatial_ui.js', 'landscape_view.js', 'landscape_ui.js', 'refine_ui.js',
  'vision_ui.js', 'texlab_ui.js', 'archive_ui.js', 'publish_ui.js', 'flight_ui.js',
  'preview13_ui.js', 'macro14_ui.js', 'dimension14_ui.js', 'quick14_ui.js', 'lighting15_view.js',
  'lighting15_ui.js', 'sky16_ui.js', 'workbench16_ui.js', 'gizmo170_ui.js', 'obj_ui.js',
  'point_placement_ui.js', 'map_tabs_ui.js',
]);

const editorStyles = inFolder('web/styles', [
  'theme.css', 'studio10.css', 'landscape.css', 'refine.css', 'vision.css',
  'texlab.css', 'flight.css', 'rockify.css', 'model110.css', 'surface112.css',
  'direct113.css', 'paint114.css', 'path114.css', 'kz115.css', 'preview13.css',
  'dimension14.css', 'macro14.css', 'quick14.css', 'lighting15.css',
]);

const themeStyles = inFolder('web/styles', [
  'skins.css', 'workbench16.css', 'sky16.css', 'i18n.css', 'gizmo170.css', 'map_tabs.css',
]);

const scripts = Object.freeze({
  desktopBridge: 'web/bridge/webview167_ui.js',
  preferences: 'web/ui/start.js',
  language: 'web/i18n/i18n.js',
  classicEditor: 'web/ui/app.js',
  workbench: 'web/ui/workbench.js',
  projectSave: 'web/ui/save16_ui.js',
  referenceGuide: 'web/ui/reference.js',
  physicsGuide: 'web/ui/airguide.js',
  compiler: 'web/ui/compiler_ui.js',
  onboarding: 'web/ui/onboarding.js',
});

const templates = Object.freeze({
  page: 'web/ui/ui.html',
  workbench: 'web/ui/workbench.html',
  onboarding: 'web/ui/onboarding.html',
  referenceGuide: 'web/ui/reference.html',
  providers: 'web/ui/providers.html',
  referenceImage: 'web/ui/vision.html',
  textureLab: 'web/ui/texlab.html',
});

const typedCore = Object.freeze({
  obj: 'web/core/typed/obj.ts',
  linkedPath: 'web/core/typed/linked-path.ts',
  pointPlacement: 'web/core/typed/point-placement.ts',
  mapTabs: 'web/core/typed/map-tabs.ts',
});
const three = 'third_party/three/build/three.min.js';

module.exports = Object.freeze({core, workbenchPlugins, editorStyles, themeStyles, scripts, templates, typedCore, three});
