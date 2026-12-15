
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

