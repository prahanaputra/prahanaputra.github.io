/**
 * Grow Kit AR Application
 * Scene-based AR experience for planting grow kit instructions
 */
(function() {
  'use strict';

  // ============================================
  // Configuration - Kids-Friendly Content
  // ============================================
  const CONFIG = {
    scenes: [
      { id: 0, title: '🌱 Insert Growing Medium', instruction: 'Fill the pot with the growing medium, leaving about 2cm from the top.', modelPath: 'models/scene1.glb', audioPath: 'audio/scene1.mp3' },
      { id: 1, title: '🌰 Plant the Seeds', instruction: 'Sprinkle the seeds evenly on the surface and cover lightly with a thin layer of growing medium.', modelPath: 'models/scene2.glb', audioPath: 'audio/scene2.mp3' },
      { id: 2, title: '💧 Water and Maintain', instruction: 'Gently water the medium until moist but not soaked. Keep soil consistently damp.', modelPath: 'models/scene3.glb', audioPath: 'audio/scene3.mp3' },
      { id: 3, title: '☀️ Move to Sunlight', instruction: 'Once seedlings emerge, place the pot in a sunny spot with indirect sunlight.', modelPath: 'models/scene4.glb', audioPath: 'audio/scene4.mp3' }
    ],
    rotationDuration: 8000,
    audioRetryAttempts: 3,
    audioRetryDelay: 500
  };

  // ============================================
  // State
  // ============================================
  const state = {
    currentScene: 0,
    audioPlaying: false,
    audioMuted: false,
    markerFound: false,
    initialized: false,
    sceneChanged: false,
    cameraReady: false,
    arjsLoaded: false,
    modelLoaded: false,
    modelLoadTime: null,
    currentModelPath: ''
  };

  // ============================================
  // DOM Elements
  // ============================================
  let elements = {};
  let arModel = null;
  let isChangingScene = false;
  let debugVisible = false;

  // ============================================
  // Debug Panel
  // ============================================
  const DebugPanel = {
    update(key, value, type = '') {
      const el = document.getElementById('debug' + key);
      if (el) {
        el.textContent = value;
        el.className = 'debug-value ' + type;
      }
    },
    toggle() {
      const panel = document.getElementById('debugPanel');
      const toggle = document.getElementById('debugToggle');
      debugVisible = !debugVisible;
      panel.classList.toggle('hidden', !debugVisible);
      toggle.classList.toggle('hidden', !debugVisible);
    },
    refresh() {
      this.update('Marker', state.markerFound ? '✓ Found!' : '🔍 Scanning...', state.markerFound ? 'success' : 'warning');

      let modelStatus = 'Not loaded';
      if (state.modelLoaded) modelStatus = '✓ Loaded';
      else if (state.currentModelPath) modelStatus = 'Loading...';
      this.update('Model', modelStatus, state.modelLoaded ? 'success' : 'warning');

      this.update('Scene', (state.currentScene + 1) + ' / ' + CONFIG.scenes.length);

      let audioStatus = 'Ready';
      if (state.audioPlaying) audioStatus = state.audioMuted ? '🔇 Muted' : '🔊 Playing';
      else if (state.audioMuted) audioStatus = '🔇 Muted';
      this.update('Audio', audioStatus, state.audioPlaying ? 'success' : '');

      this.update('Camera', state.cameraReady ? '✓ Ready' : '⏳ Starting', state.cameraReady ? 'success' : 'warning');
      this.update('ARJS', state.arjsLoaded ? '✓ Ready' : '⏳ Loading', state.arjsLoaded ? 'success' : 'warning');
    },
    log(message, type = 'info') {
      console.log('[DEBUG][' + type.toUpperCase() + ']', message);
      this.refresh();
    }
  };

  // ============================================
  // Audio Handler
  // ============================================
  const AudioHandler = {
    currentAudio: null,
    init() {
      console.log('AudioHandler initialized');
      DebugPanel.log('Audio system ready');
    },
    async play(audioPath, attempts = 1) {
      try {
        this.stop();
        this.currentAudio = new Audio();
        this.currentAudio.src = audioPath;
        this.currentAudio.preload = 'auto';
        this.currentAudio.volume = state.audioMuted ? 0 : 1;

        await new Promise((resolve, reject) => {
          const playPromise = this.currentAudio.play();
          if (playPromise !== undefined) {
            playPromise.then(() => resolve())
              .catch((error) => {
                DebugPanel.log('Audio autoplay blocked - will retry on interaction', 'warning');
                if (attempts < CONFIG.audioRetryAttempts) {
                  setTimeout(() => resolve(), CONFIG.audioRetryDelay);
                } else {
                  resolve();
                }
              });
          }
        });

        state.audioPlaying = true;
        DebugPanel.log('Audio playing: ' + audioPath, 'success');
        updateAudioIndicator();

        this.currentAudio.addEventListener('ended', () => {
          state.audioPlaying = false;
          updateAudioIndicator();
          DebugPanel.log('Audio finished', 'info');
        });
        this.currentAudio.addEventListener('pause', () => {
          state.audioPlaying = false;
          updateAudioIndicator();
        });
      } catch (error) {
        console.warn('Audio play failed:', error.message);
        state.audioPlaying = false;
        updateAudioIndicator();
      }
    },
    stop() {
      if (this.currentAudio) {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio = null;
      }
      state.audioPlaying = false;
      updateAudioIndicator();
    },
    toggleMute() {
      state.audioMuted = !state.audioMuted;
      if (this.currentAudio) this.currentAudio.volume = state.audioMuted ? 0 : 1;
      DebugPanel.log('Audio muted: ' + state.audioMuted, 'info');
      return state.audioMuted;
    }
  };

  // ============================================
  // Model Handler
  // ============================================
  const ModelHandler = {
    setModel(modelPath) {
      if (!arModel) {
        console.error('AR model entity not found');
        DebugPanel.log('AR model entity NOT FOUND!', 'error');
        return;
      }

      state.currentModelPath = modelPath;
      state.modelLoaded = false;
      state.modelLoadTime = Date.now();

      console.log('Loading model:', modelPath);
      DebugPanel.log('Loading model: ' + modelPath, 'info');

      arModel.setAttribute('gltf-model', modelPath);
      arModel.setAttribute('animation', {
        property: 'rotation',
        to: '0 360 0',
        dur: CONFIG.rotationDuration,
        easing: 'linear',
        loop: true
      });

      arModel.addEventListener('model-loaded', onModelLoaded);
      arModel.addEventListener('model-error', onModelError);
    }
  };

  function onModelLoaded() {
    const loadTime = Date.now() - (state.modelLoadTime || Date.now());
    state.modelLoaded = true;
    console.log('Model loaded successfully in ' + loadTime + 'ms');
    DebugPanel.log('Model loaded (' + loadTime + 'ms)', 'success');
    DebugPanel.refresh();
  }

  function onModelError(error) {
    console.error('Model load error:', error);
    DebugPanel.log('Model load failed!', 'error');
    state.modelLoaded = false;
  }

  // ============================================
  // UI Updates
  // ============================================
  function updateAudioIndicator() {
    const indicator = elements.audioToggle;
    if (!indicator) return;
    indicator.textContent = state.audioMuted || !state.audioPlaying ? '🔊' : '🔈';
    indicator.classList.toggle('muted', state.audioMuted);
  }

  function updateSceneIndicators() {
    const dots = document.querySelectorAll('.scene-dot');
    dots.forEach((dot, index) => dot.classList.toggle('active', index === state.currentScene));
  }

  function updateSceneUI() {
    const scene = CONFIG.scenes[state.currentScene];
    elements.sceneTitle.textContent = scene.title;
    elements.sceneInstruction.textContent = scene.instruction;
    elements.prevBtn.disabled = state.currentScene === 0;
    elements.nextBtn.disabled = state.currentScene === CONFIG.scenes.length - 1 && !isChangingScene;

    // Kids-friendly button text with emoji icons
    const isLastScene = state.currentScene === CONFIG.scenes.length - 1;
    elements.nextBtn.innerHTML = isLastScene ? '🔄 Start Over' : 'Next ➡️';
    elements.prevBtn.innerHTML = '⬅️ Back';

    updateSceneIndicators();
  }

  function showMarkerStatus(show) {
    elements.markerStatus.textContent = show ? 'Found it! 🌟' : 'Searching...';
    elements.markerStatus.classList.toggle('visible', show);
  }

  function hideLoadingScreen() {
    elements.loadingScreen.classList.add('hidden');
  }

  // ============================================
  // Scene Management
  // ============================================
  async function changeScene(newSceneIndex, playAudio = true) {
    if (newSceneIndex < 0 || newSceneIndex >= CONFIG.scenes.length || isChangingScene) return;
    isChangingScene = true;

    state.currentScene = newSceneIndex;
    state.sceneChanged = true;
    state.modelLoaded = false;

    console.log('Changing to scene:', newSceneIndex);
    DebugPanel.log('Scene change to: ' + (newSceneIndex + 1), 'info');

    updateSceneUI();
    const scene = CONFIG.scenes[newSceneIndex];
    ModelHandler.setModel(scene.modelPath);

    if (playAudio) {
      await new Promise(resolve => setTimeout(resolve, 300));
      AudioHandler.play(scene.audioPath);
    }

    setTimeout(() => { isChangingScene = false; }, 500);
    DebugPanel.refresh();
  }

  function nextScene() {
    changeScene(state.currentScene < CONFIG.scenes.length - 1 ? state.currentScene + 1 : 0, true);
  }

  function previousScene() {
    if (state.currentScene > 0) changeScene(state.currentScene - 1, true);
  }

  // ============================================
  // Event Handlers
  // ============================================
  function setupEventListeners() {
    document.getElementById('debugToggle').addEventListener('click', () => DebugPanel.toggle());
    elements.nextBtn.addEventListener('click', nextScene);
    elements.prevBtn.addEventListener('click', previousScene);
    elements.audioToggle.addEventListener('click', () => {
      const isMuted = AudioHandler.toggleMute();
      elements.audioToggle.classList.toggle('muted', isMuted);
      DebugPanel.refresh();
    });

    const initAudio = () => {
      AudioHandler.init();
      document.removeEventListener('click', initAudio);
      document.removeEventListener('touchstart', initAudio);
    };
    document.addEventListener('click', initAudio, { once: true });
    document.addEventListener('touchstart', initAudio, { once: true });
  }

  function setupMarkerEvents() {
    const marker = document.getElementById('hiroMarker');
    if (!marker) {
      console.error('Hiro marker not found!');
      DebugPanel.log('Hiro marker element NOT FOUND!', 'error');
      return;
    }

    console.log('Marker element found, setting up events...');
    DebugPanel.log('Marker events configured', 'success');

    // AR.js v3.4.5 fires both camelCase and lowercase
    ['markerFound', 'markerfound'].forEach(evt => {
      marker.addEventListener(evt, () => {
        if (!state.markerFound) {
          state.markerFound = true;
          showMarkerStatus(true);
          DebugPanel.log('Marker detected', 'success');
          AudioHandler.play(CONFIG.scenes[state.currentScene].audioPath);
        }
      });
    });

    ['markerLost', 'markerlost'].forEach(evt => {
      marker.addEventListener(evt, () => {
        if (state.markerFound) {
          state.markerFound = false;
          showMarkerStatus(false);
          DebugPanel.log('Marker lost', 'warning');
          AudioHandler.stop();
        }
      });
    });

    // Reliable polling fallback
    setInterval(() => {
      try {
        const markerEl = document.getElementById('hiroMarker');
        if (markerEl && markerEl.components && markerEl.components['a-marker']) {
          const isTracked = markerEl.components['a-marker'].data.found === true;
          if (isTracked && !state.markerFound) {
            state.markerFound = true;
            showMarkerStatus(true);
            DebugPanel.update('Marker', '✓ Detected (Sync)', 'success');
          } else if (!isTracked && state.markerFound) {
            state.markerFound = false;
            showMarkerStatus(false);
            AudioHandler.stop();
          }
        }
      } catch (e) {
        // Ignore during initialization
      }
    }, 1000);
  }

  function checkARJSLoaded() {
    const scene = document.querySelector('a-scene');
    if (scene && scene.hasLoaded) {
      state.arjsLoaded = true;
      DebugPanel.update('ARJS', '✓ Loaded v3.4.5', 'success');
      console.log('A-Frame & AR.js ready');
    } else {
      DebugPanel.update('ARJS', '⏳ Loading...', 'warning');
    }
  }

  function checkCameraAccess() {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      state.cameraReady = true;
      DebugPanel.log('Camera API available', 'success');
      DebugPanel.update('Camera', '✓ Ready', 'success');
    } else {
      DebugPanel.log('Camera API unavailable', 'warning');
    }
  }

  // ============================================
  // Initialization
  // ============================================
  async function init() {
    console.log('🌱 Grow Kit AR starting...');
    DebugPanel.log('Starting your garden adventure!', 'info');

    elements = {
      loadingScreen: document.getElementById('loadingScreen'),
      sceneTitle: document.getElementById('sceneTitle'),
      sceneInstruction: document.getElementById('sceneInstruction'),
      sceneIndicator: document.getElementById('sceneIndicator'),
      prevBtn: document.getElementById('prevBtn'),
      nextBtn: document.getElementById('nextBtn'),
      audioToggle: document.getElementById('audioToggle'),
      markerStatus: document.getElementById('markerStatus'),
      uiOverlay: document.getElementById('uiOverlay')
    };

    arModel = document.getElementById('arModel');
    if (!arModel) {
      console.error('arModel element not found!');
      DebugPanel.log('arModel element NOT FOUND!', 'error');
    } else {
      DebugPanel.log('arModel entity found', 'success');
    }

    const scene = document.querySelector('a-scene');
    const onSceneReady = () => {
      if (state.initialized) return;
      state.initialized = true;

      DebugPanel.log('A-Frame scene ready', 'success');
      setTimeout(() => {
        checkARJSLoaded();
        DebugPanel.refresh();
      }, 1500);

      setupEventListeners();
      setupMarkerEvents();
      updateSceneUI();

      setTimeout(() => hideLoadingScreen(), 1500);
      
      const firstScene = CONFIG.scenes[0];
      ModelHandler.setModel(firstScene.modelPath);

      setTimeout(checkCameraAccess, 3000);
      console.log('AR Grow Kit initialized');
      DebugPanel.log('App initialized', 'success');
      DebugPanel.refresh();

      setInterval(() => DebugPanel.refresh(), 1000);
    };

    if (scene && scene.hasLoaded) {
      onSceneReady();
    } else {
      scene.addEventListener('loaded', onSceneReady);
    }

    setTimeout(() => {
      if (!state.initialized) onSceneReady();
    }, 10000);
  }

  // ============================================
  // Start Application
  // ============================================
  document.addEventListener('DOMContentLoaded', init);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) AudioHandler.stop();
  });

  window.addEventListener('beforeunload', () => AudioHandler.stop());
})();