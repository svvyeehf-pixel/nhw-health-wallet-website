/* face.js: on-device face template (128 numbers) via face-api. The image itself is never stored or sent. */
(function () {
  'use strict';
  var stream = null, loading = null;
  var NHWFace = {
    available: function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.faceapi); },
    loadModels: function () {
      if (loading) return loading;
      loading = (async function () {
        await faceapi.nets.tinyFaceDetector.loadFromUri('models');
        await faceapi.nets.faceLandmark68Net.loadFromUri('models');
        await faceapi.nets.faceRecognitionNet.loadFromUri('models');
      })().catch(function (e) { loading = null; throw e; });
      return loading;
    },
    startCamera: async function (video) {
      NHWFace.stopCamera();
      var tries = [{ facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, { facingMode: 'user' }, true];
      var err = null;
      for (var i = 0; i < tries.length && !stream; i++) {
        try { stream = await navigator.mediaDevices.getUserMedia({ video: tries[i], audio: false }); } catch (e) { err = e; if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw e; }
      }
      if (!stream) throw err || new Error('camera');
      video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', ''); video.setAttribute('autoplay', '');
      video.muted = true; video.playsInline = true; video.srcObject = stream;
      try { await video.play(); } catch (e) { /* iOS may reject until frames arrive; readiness is checked below */ }
      var t0 = Date.now();
      while ((!video.videoWidth || video.readyState < 2) && Date.now() - t0 < 6000) {
        await new Promise(function (r) { setTimeout(r, 100); });
        if (video.paused) { try { await video.play(); } catch (e) {} }
      }
      if (!video.videoWidth) throw new Error('camera-no-frames');
    },
    stopCamera: function () { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } },
    lastError: null,
    _canvas: null,
    detect: async function (video) {
      var isVid = video.tagName === 'VIDEO';
      if (isVid && (!video.videoWidth || video.readyState < 2)) return null;
      // Copy the frame to a canvas first: face-api reads a canvas reliably on iOS Safari, a live video element not always.
      var c = NHWFace._canvas || (NHWFace._canvas = document.createElement('canvas'));
      var w = isVid ? video.videoWidth : (video.naturalWidth || video.width), h = isVid ? video.videoHeight : (video.naturalHeight || video.height), k = Math.min(1, 640 / Math.max(w, h));
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      var sizes = [416, 320, 512], r = null;
      for (var i = 0; i < sizes.length && !r; i++) {
        try {
          r = await faceapi.detectSingleFace(c, new faceapi.TinyFaceDetectorOptions({ inputSize: sizes[i], scoreThreshold: 0.3 })).withFaceLandmarks().withFaceDescriptor();
        } catch (e) {
          NHWFace.lastError = e;
          if (!NHWFace._cpu && faceapi.tf && faceapi.tf.setBackend) { NHWFace._cpu = true; try { await faceapi.tf.setBackend('cpu'); await faceapi.tf.ready(); } catch (e2) {} }
          else throw e;
        }
      }
      return r ? { descriptor: Array.from(r.descriptor), box: r.detection.box, score: r.detection.score } : null;
    },
    average: function (list) {
      var out = new Array(128).fill(0);
      list.forEach(function (d) { for (var i = 0; i < 128; i++) out[i] += d[i] / list.length; });
      return out;
    },
    distance: function (a, b) { var t = 0; for (var i = 0; i < 128; i++) { var x = a[i] - b[i]; t += x * x; } return Math.sqrt(t); },
    errorText: function (e) {
      var n = e && e.name;
      if (n === 'NotAllowedError' || n === 'SecurityError') return 'لم يتم السماح باستخدام الكاميرا. فعّل إذن الكاميرا للتطبيق من إعدادات الهاتف.';
      if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'لم يتم العثور على كاميرا أمامية في هذا الجهاز.';
      if (n === 'NotReadableError') return 'الكاميرا مستخدمة من تطبيق آخر. أغلقه وحاول مرة أخرى.';
      return 'تعذر تشغيل الكاميرا أو تحميل نموذج التعرف على الوجه.';
    }
  };
  window.NHWFace = NHWFace;
})();
