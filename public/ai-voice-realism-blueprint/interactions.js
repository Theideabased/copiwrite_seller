
  (function(){
    var wrap = document.querySelector('.wave-divider');
    var count = 34;
    for (var i = 0; i < count; i++){
      var bar = document.createElement('span');
      var h = 5 + Math.round(Math.abs(Math.sin(i * 0.6)) * 13);
      bar.style.height = h + 'px';
      if (i % 5 === 0) bar.classList.add('accent');
      wrap.appendChild(bar);
    }
  })();

  (function(){
    var form = document.getElementById('tts-demo');
    if (!form) return;
    var input = document.getElementById('tts-input');
    var voice = document.getElementById('tts-voice');
    var button = document.getElementById('tts-generate');
    var status = document.getElementById('tts-status');
    var audio = document.getElementById('tts-audio');
    var download = document.getElementById('tts-download');
    var modal = document.getElementById('tts-purchase-modal');
    var modalClose = document.getElementById('tts-modal-close');
    var usedKey = 'copiwrite-tts-demo-used';
    var audioUrl = '';

    function demoWasUsed() {
      try { return localStorage.getItem(usedKey) === 'true'; }
      catch (_) { return document.cookie.split('; ').some(function(cookie){ return cookie.indexOf('copiwrite_tts_used=1') === 0; }); }
    }

    function showPurchasePrompt() {
      if (modal && typeof modal.showModal === 'function') modal.showModal();
      else window.location.href = '/ai-voice-realism-blueprint/checkout';
    }

    modalClose.addEventListener('click', function(){ modal.close(); });
    modal.addEventListener('click', function(event){
      if (event.target === modal) modal.close();
    });

    form.addEventListener('submit', async function(event){
      event.preventDefault();
      if (demoWasUsed()) {
        showPurchasePrompt();
        return;
      }
      var text = input.value.trim();
      if (!text) return;
      button.disabled = true;
      status.textContent = 'Generating your voice sample…';
      audio.hidden = true;
      download.hidden = true;
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      try {
        var response = await fetch('/api/tts', {
          method: 'POST',
          headers: {'Content-Type':'application/json'},
          body: JSON.stringify({input:text, voice:voice.value, speed:1})
        });
        if (!response.ok) {
          var error = await response.json().catch(function(){ return {}; });
          if (response.status === 402) {
            try { localStorage.setItem(usedKey, 'true'); } catch (_) {}
            showPurchasePrompt();
            status.textContent = error.message || 'Your free voice sample has been used.';
            return;
          }
          throw new Error(error.message || 'Voice generation failed. Please try again.');
        }
        audioUrl = URL.createObjectURL(await response.blob());
        try { localStorage.setItem(usedKey, 'true'); } catch (_) {}
        audio.src = audioUrl;
        download.href = audioUrl;
        audio.hidden = false;
        download.hidden = false;
        status.textContent = 'Your voice sample is ready.';
        await audio.play().catch(function(){});
      } catch (error) {
        status.textContent = error.message || 'Voice generation failed. Please try again.';
      } finally {
        button.disabled = false;
      }
    });
    window.addEventListener('pagehide', function(){
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    });
  })();


  (function(){
    var wrap = document.getElementById('wave1');
    var count = 34;
    for (var i = 0; i < count; i++){
      var bar = document.createElement('span');
      var h = 5 + Math.round(Math.abs(Math.sin(i * 0.6)) * 13);
      bar.style.height = h + 'px';
      if (i % 5 === 0) bar.classList.add('accent');
      wrap.appendChild(bar);
    }
  })();


  (function(){
    var wrap = document.getElementById('waveline');
    var count = 26;
    for (var i = 0; i < count; i++){
      var bar = document.createElement('span');
      var h = 4 + Math.round(Math.abs(Math.sin(i * 0.7)) * 10);
      bar.style.height = h + 'px';
      if (i % 4 === 0) bar.classList.add('accent');
      wrap.appendChild(bar);
    }
  })();


  (function(){
    var track = document.getElementById('testiTrack');
    var dots = document.getElementById('testiDots').children;
    var items = track.children;
    track.addEventListener('scroll', function(){
      var i = Math.round(track.scrollLeft / items[0].getBoundingClientRect().width);
      for (var j = 0; j < dots.length; j++){
        dots[j].className = (j === i) ? 'active' : '';
      }
    }, { passive:true });
  })();


  (function(){
    var track = document.getElementById('track');
    var dots = document.getElementById('dots').children;
    var cards = track.children;
    track.addEventListener('scroll', function(){
      var i = Math.round(track.scrollLeft / cards[0].getBoundingClientRect().width);
      for (var j = 0; j < dots.length; j++){
        dots[j].className = (j === i) ? 'active' : '';
      }
    }, { passive:true });
  })();


  (function(){
    var items = document.querySelectorAll('#faqList .faq-item');
    items.forEach(function(item){
      var btn = item.querySelector('.faq-q');
      btn.addEventListener('click', function(){
        var isOpen = item.classList.contains('open');
        item.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(!isOpen));
      });
    });
  })();

  (function(){
    var status = document.getElementById('sf2OfferStatus');
    var countdown = document.getElementById('sf2Countdown');
    var oldPrice = document.getElementById('sf2OriginalPrice');
    var prices = document.querySelectorAll('[data-blueprint-price]');
    if (!status || !countdown || !prices.length) return;

    var expiresAt = 0;
    var timer;
    function setPrice(amount) {
      var label = amount === 990000 ? '₦9,900' : '₦22,500';
      prices.forEach(function(node){ node.textContent = label; });
      if (amount === 2250000) {
        status.firstChild.textContent = 'Current price';
        countdown.hidden = true;
        oldPrice.hidden = true;
      }
    }
    function tick() {
      var remaining = Math.max(0, expiresAt - Date.now());
      if (!remaining) {
        setPrice(2250000);
        if (timer) clearInterval(timer);
        return;
      }
      var totalSeconds = Math.ceil(remaining / 1000);
      var hours = Math.floor(totalSeconds / 3600);
      var minutes = Math.floor((totalSeconds % 3600) / 60);
      var seconds = totalSeconds % 60;
      countdown.textContent = [hours, minutes, seconds].map(function(part){
        return String(part).padStart(2, '0');
      }).join(':');
      status.firstChild.textContent = 'Offer ends in ';
      setPrice(990000);
    }

    fetch('/api/blueprint/offer-session', { method:'GET', credentials:'same-origin', cache:'no-store' })
      .then(function(response){
        if (!response.ok) throw new Error('Offer timer unavailable');
        return response.json();
      })
      .then(function(offer){
        expiresAt = offer.expiresAt;
        setPrice(offer.priceKobo);
        tick();
        if (offer.remainingMs > 0) timer = setInterval(tick, 1000);
      })
      .catch(function(){
        status.textContent = 'Current price at checkout';
        countdown.hidden = true;
        oldPrice.hidden = true;
      });
  })();

