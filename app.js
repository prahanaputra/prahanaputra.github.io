(function () {
  'use strict';

  // ================= CONFIG =================
  const CONFIG = {
    scenes: [
      {
        id: 0,
        title: '👋 Selamat Datang',
        instruction: 'Pindai marker untuk memulai pengalaman Grow Kit Anda.',
        modelPath: 'models/scene0.glb',
        audioPath: 'audio/scene0.mp3'
      },
      {
        id: 1,
        title: '🌱 Masukkan Media Tanam',
        instruction: 'Isi pot dengan tanah hingga penuh.',
        modelPath: 'models/scene1.glb',
        audioPath: 'audio/scene1.mp3'
      },
      {
        id: 2,
        title: '🌰 Tanam Benih',
        instruction: 'Gali sedikit media tanam, masukkan benih, dan tutup kembali.',
        modelPath: 'models/scene2.glb',
        audioPath: 'audio/scene2.mp3'
      },
      {
        id: 3,
        title: '💧 Beri Air pada Tanaman',
        instruction: 'Siram dengan lembut dan jaga agar tetap lembab.',
        modelPath: 'models/scene3.glb',
        audioPath: 'audio/scene3.mp3'
      },
      {
        id: 4,
        title: '☀️ Tempatkan di Bawah Sinar Matahari',
        instruction: 'Tempatkan di bawah sinar matahari ketika benih mulai berkecambah.',
        modelPath: 'models/scene4.glb',
        audioPath: 'audio/scene4.mp3'
      }
    ]
  };

  // ================= STATE =================
  const state = {
    currentScene: 0,
    audioMuted: false,
    markerFound: false,
    modelAngle: 0, // Track rotation angle on Y-axis
    modelTilt: 300  // Fixed tilt angle on X-axis (degrees)
  };

  // ================= ELEMENTS =================
  let elements = {};
  let arModel = null;
  let marker = null;
  let currentAudio = null;

  // ================= INIT =================
  function init() {
    console.log('🌱 Grow Kit AR Ready');

    elements = {
      loadingScreen: document.getElementById('loadingScreen'),
      sceneTitle: document.getElementById('sceneTitle'),
      sceneInstruction: document.getElementById('sceneInstruction'),
      prevBtn: document.getElementById('prevBtn'),
      nextBtn: document.getElementById('nextBtn'),
      audioToggle: document.getElementById('audioToggle'),
      markerStatus: document.getElementById('markerStatus')
    };

    arModel = document.getElementById('arModel');
    marker = document.getElementById('hiroMarker');

    setupButtons();
    setupMarkerEvents();
    startRotationLoop();

    changeScene(0, false);

    setTimeout(() => {
      elements.loadingScreen?.classList.add('hidden');
    }, 1200);
  }

  // ================= BUTTON =================
  function setupButtons() {
    elements.nextBtn.addEventListener('click', nextScene);
    elements.prevBtn.addEventListener('click', prevScene);

    elements.audioToggle.addEventListener('click', () => {
      state.audioMuted = !state.audioMuted;

      elements.audioToggle.textContent = state.audioMuted ? '🔇' : '🔊';

      if (state.audioMuted) {
        stopAudio();
      } else if (state.markerFound) {
        playCurrentAudio();
      }
    });
  }

  // ================= MARKER =================
  function setupMarkerEvents() {
    if (!marker) return;

    marker.addEventListener('markerFound', () => {
      console.log('✅ MARKER FOUND');

      state.markerFound = true;
      showMarkerStatus(true);

      playCurrentAudio();
    });

    marker.addEventListener('markerLost', () => {
      console.log('❌ MARKER LOST');

      state.markerFound = false;
      showMarkerStatus(false);

      stopAudio();
    });
  }

  function showMarkerStatus(show) {
    if (!elements.markerStatus) return;

    elements.markerStatus.textContent = show ? 'Found it! 🌟' : 'Searching...';
    elements.markerStatus.classList.toggle('visible', show);
  }

  // ================= SCENE =================
  function changeScene(index, playAudio = true) {
    if (index < 0 || index >= CONFIG.scenes.length) return;

    state.currentScene = index;
    const scene = CONFIG.scenes[index];

    // update UI
    elements.sceneTitle.textContent = scene.title;
    elements.sceneInstruction.textContent = scene.instruction;

    elements.prevBtn.disabled = index === 0;
    elements.nextBtn.disabled = index === CONFIG.scenes.length - 1;

    // load model
    loadModel(scene.modelPath);

    // update audio jika marker sedang terlihat
    if (state.markerFound && playAudio) {
      playCurrentAudio();
    }
  }

  function nextScene() {
    changeScene(state.currentScene + 1, true);
  }

  function prevScene() {
    changeScene(state.currentScene - 1, true);
  }

  // ================= MODEL =================
  function loadModel(path) {
    if (!arModel) return;

    // Remove any existing animations
    arModel.removeAttribute('animation');
    arModel.removeAttribute('animation__float');

    arModel.setAttribute('gltf-model', path);

    // Reset angle when loading new model
    state.modelAngle = 0;
    arModel.setAttribute('rotation', `${state.modelTilt} 0 0`);
  }

  // ================= ROTATION LOOP =================
  function startRotationLoop() {
    function rotate() {
      state.modelAngle += 0.3; // Speed: higher = faster
      arModel.setAttribute('rotation', `${state.modelTilt} ${state.modelAngle} 0`);
      requestAnimationFrame(rotate);
    }
    rotate();
  }

  // ================= AUDIO =================
  function playCurrentAudio() {
    const scene = CONFIG.scenes[state.currentScene];
    if (!scene) return;

    playAudioFile(scene.audioPath);
  }

  function playAudioFile(path) {
    if (state.audioMuted) return;

    stopAudio();

    currentAudio = new Audio(path);

    currentAudio.play().catch(err => {
      console.warn('Audio blocked:', err);
    });
  }

  function stopAudio() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
    }
  }

  // ================= START =================
  document.addEventListener('DOMContentLoaded', init);

})();