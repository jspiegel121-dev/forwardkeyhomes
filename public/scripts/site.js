// Small replacement for the interactive parts of the original React site:
// mobile menu, FAQ accordion, the options review form and the options guide.
(function () {
  'use strict';

  var BTN = 'inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';
  var ARROW = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>';
  var SPINNER = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle animate-spin" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>';
  var CHECK = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check text-sage mb-5" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg>';

  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }
  function text(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  // Mobile menu
  var toggle = document.querySelector('.menu-toggle');
  var mobileNav = document.getElementById('mobile-nav');
  if (toggle && mobileNav) {
    var icons = toggle.querySelectorAll('svg');
    var setOpen = function (open) {
      mobileNav.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      icons[0].toggleAttribute('hidden', open);
      icons[1].toggleAttribute('hidden', !open);
    };
    toggle.addEventListener('click', function () { setOpen(mobileNav.hidden); });
    mobileNav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  }

  // FAQ: one answer open at a time within each list
  document.querySelectorAll('.faq-trigger').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var answer = document.getElementById(btn.getAttribute('aria-controls'));
      var opening = btn.getAttribute('aria-expanded') !== 'true';
      btn.closest('.faq-item').parentElement.querySelectorAll('.faq-trigger').forEach(function (other) {
        other.setAttribute('aria-expanded', 'false');
        var a = document.getElementById(other.getAttribute('aria-controls'));
        if (a) a.hidden = true;
      });
      if (opening && answer) {
        btn.setAttribute('aria-expanded', 'true');
        answer.hidden = false;
      }
    });
  });

  // Options review request form
  var requestForm = document.getElementById('request-form');
  if (requestForm) {
    var SITUATIONS = ['behind on payments', 'pre-foreclosure notice received', 'exploring options'];
    var TIMELINES = ['as soon as possible', 'within 30 days', 'within 1–3 months', 'just exploring'];
    var submit = requestForm.querySelector('button[type="submit"]');
    var submitHtml = submit.innerHTML;
    var sending = false;

    var validate = function (d) {
      var e = {};
      if (!d.name || d.name.length > 100) e.name = 'Please enter your name.';
      if (!d.phone || d.phone.length > 30 || !/^[+()\d\s.-]+$/.test(d.phone) || d.phone.replace(/\D/g, '').length < 7) e.phone = 'Please enter a valid phone number.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) || d.email.length > 255) e.email = 'Please enter a valid email address.';
      if (!d.property_address || d.property_address.length > 300) e.property_address = 'Please enter the property address.';
      if (SITUATIONS.indexOf(d.situation) < 0) e.situation = 'Please choose your situation.';
      if (TIMELINES.indexOf(d.timeline) < 0) e.timeline = 'Please choose your timeline.';
      if (d.message.length > 3000) e.message = 'Please keep your message under 3,000 characters.';
      if (!d.consent) e.consent = 'Please agree to the privacy notice before submitting.';
      return e;
    };

    var showErrors = function (errors) {
      requestForm.querySelectorAll('.field-error').forEach(function (n) { n.remove(); });
      ['name', 'phone', 'email', 'property_address', 'situation', 'timeline', 'message', 'consent'].forEach(function (k) {
        var input = requestForm.querySelector('[name="' + k + '"]');
        if (!input) return;
        if (k !== 'message') input.setAttribute('aria-invalid', String(!!errors[k]));
        if (k !== 'consent') {
          if (errors[k]) input.setAttribute('aria-describedby', k + '-error');
          else input.removeAttribute('aria-describedby');
        }
        if (!errors[k]) return;
        var span = el('<span id="' + k + '-error" class="field-error" role="alert"></span>');
        span.textContent = errors[k];
        (k === 'consent' ? input.closest('label') : input).after(span);
      });
    };

    requestForm.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      if (sending) return;
      var fd = new FormData(requestForm);
      var d = {};
      ['name', 'phone', 'email', 'property_address', 'situation', 'timeline', 'message', 'website'].forEach(function (k) {
        d[k] = String(fd.get(k) || '').trim();
      });
      d.consent = fd.get('consent') === 'on';
      var errors = validate(d);
      showErrors(errors);
      var old = requestForm.querySelector('p.field-error');
      if (old) old.remove();
      if (Object.keys(errors).length) return;

      sending = true;
      submit.disabled = true;
      submit.innerHTML = SPINNER + 'Sending your request…';
      try {
        var res = await fetch('/api/request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(d),
        });
        if (!res.ok) throw new Error('Request failed');
        requestForm.parentElement.replaceChildren(el(
          '<div role="status" class="py-8">' + CHECK +
          '<h2 class="text-3xl">Your request is received.</h2>' +
          '<p class="mt-5 text-muted-foreground">Thank you for reaching out. We respond within 24 hours to talk through your options. There’s no obligation.</p>' +
          '<a class="' + BTN.replace('whitespace-nowrap text-sm', 'whitespace-nowrap rounded-md text-sm font-medium') + ' border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2 mt-7" href="/your-options">Explore your options' + ARROW + '</a>' +
          '</div>'));
      } catch (err) {
        submit.before(el('<p role="alert" class="field-error mb-4">We couldn’t save your request. Please try again. Your information has not been submitted.</p>'));
        submit.disabled = false;
        submit.innerHTML = submitHtml;
      } finally {
        sending = false;
      }
    });
  }

  // Options guide (Cloudflare Workers AI)
  var guideForm = document.getElementById('guide-form');
  if (guideForm) {
    var gSubmit = guideForm.querySelector('button[type="submit"]');
    var gSubmitHtml = gSubmit.innerHTML;
    var status = guideForm.querySelector('[role="status"]');
    var layout = guideForm.closest('.form-layout');
    var busy = false;

    var setError = function (msg) {
      var old = guideForm.querySelector('p.field-error');
      if (old) old.remove();
      if (msg) {
        var p = el('<p role="alert" class="field-error mb-4"></p>');
        p.textContent = msg;
        gSubmit.before(p);
      }
    };

    guideForm.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      if (busy) return;
      var fd = new FormData(guideForm);
      var d = {
        paymentStatus: String(fd.get('paymentStatus') || ''),
        timeline: String(fd.get('timeline') || ''),
        concerns: String(fd.get('concerns') || '').trim(),
        consent: fd.get('consent') === 'on',
      };
      if (!d.paymentStatus || !d.timeline || !d.concerns || d.concerns.length > 2000 || !d.consent) {
        setError('Choose your payment status and timeline, share your concern, and agree to AI processing.');
        return;
      }
      busy = true;
      setError('');
      var prev = layout.parentElement.querySelector('article.guide-article');
      if (prev) prev.remove();
      gSubmit.disabled = true;
      gSubmit.innerHTML = SPINNER + 'Preparing your guide…';
      status.innerHTML = '<p class="mt-4 text-sm text-muted-foreground">Considering your situation…</p>';
      try {
        var res = await fetch('/api/guide', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(d),
        });
        var data = await res.json().catch(function () { return {}; });
        setError(data.error || '');
        if (data.text) {
          layout.after(el(
            '<article class="site-container mt-12 guide-article"><div class="article-narrow">' +
            '<h2 class="section-heading">Your starting point</h2>' +
            '<p class="guide-result mt-6">' + text(data.text) + '</p>' +
            '<p class="explainer-note">This AI-generated guide is general information—not legal or financial advice. Confirm details with your servicer and independent professionals.</p>' +
            '<a class="' + BTN + ' bg-primary text-primary-foreground hover:bg-primary/90 rounded-md font-semibold h-9 px-4 py-2 mt-6" href="/get-my-options">Talk with Forward Key Homes' + ARROW + '</a>' +
            '</div></article>'));
        } else if (!data.error) {
          throw new Error('Empty guide');
        }
      } catch (err) {
        setError('The guide is unavailable. Please request a free options review instead.');
      } finally {
        busy = false;
        gSubmit.disabled = false;
        gSubmit.innerHTML = gSubmitHtml;
        status.innerHTML = '';
      }
    });
  }
})();
