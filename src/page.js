<script>
/* ------------------------------------------------------------------
   SETTINGS (filled in by build.py from its CONFIG block)
   ENDPOINT     the Google Sheet script's /exec URL. Empty = test mode:
                nothing is sent, a "test mode" bar shows.
   LEAD_SECRET  must match LEAD_SECRET in TimeshareLeadHandler.gs.
   RULES        the buyer's qualifying rules. Anyone who doesn't meet
                them sees the "not a fit" screen and is NOT sent.
   ------------------------------------------------------------------ */
var ENDPOINT    = {{ENDPOINT}};
var LEAD_SECRET = {{LEAD_SECRET}};
var RULES       = {{RULES}};
var GADS_SEND_TO = {{GADS_SEND_TO}};   // optional direct Google Ads conversion ('AW-…/label'); empty when the media buyer's GTM handles it

var RESORTS = ['Bluegreen','Capital Vacations','Club Wyndham','Diamond Resorts','Disney Vacation Club','Exploria','Festiva','Hilton Grand Vacations',
  'Holiday Inn Club Vacations','Hyatt Vacation Club','Marriott Vacation Club','Massanutten','Orange Lake','RCI','Royal Holiday','Sheraton Vacation Club',
  'Shell Vacations Club','Silverleaf','Spinnaker','Travel + Leisure Club','Vidanta','Vistana','Welk Resorts','Westgate','Westin Vacation Club',
  'WorldMark','Wyndham Destinations','Not Sure / Other'];

/* Where the visitor came from: kept for the whole visit so every lead can be
   traced to the ad, vendor or Everflow click that sent it. */
var SRC_KEYS = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','gbraid','wbraid',
                'fbclid','msclkid','_ef_transaction_id','aff','sub1','sub2','sub3'];
var source = (function(){
  var out = {};
  try { out = JSON.parse(sessionStorage.getItem('emt_src') || '{}') || {}; } catch(e){}
  var p = new URLSearchParams(location.search);
  SRC_KEYS.forEach(function(k){ if (p.get(k)) out[k] = p.get(k).slice(0, 200); });
  if (!out.landing_url){ out.landing_url = location.href.slice(0, 500); out.referrer = (document.referrer || '').slice(0, 300); }
  try { sessionStorage.setItem('emt_src', JSON.stringify(out)); } catch(e){}
  return out;
})();

if (!ENDPOINT) document.getElementById('previewBar').hidden = false;
if (ENDPOINT && GADS_SEND_TO) {
  var gid = GADS_SEND_TO.split('/')[0], g = document.createElement('script'); g.async = true;
  g.src = 'https://www.googletagmanager.com/gtag/js?id=' + gid; document.head.appendChild(g);
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function(){ dataLayer.push(arguments); };
  gtag('js', new Date()); gtag('config', gid);
}

var sel = document.getElementById('resort');
RESORTS.forEach(function(r){ var o = document.createElement('option'); o.value = o.textContent = r; sel.appendChild(o); });

var answers = {};
document.querySelectorAll('.yn').forEach(function(row){
  row.querySelectorAll('button').forEach(function(b){
    b.addEventListener('click', function(){
      row.querySelectorAll('button').forEach(function(x){ x.classList.remove('on'); });
      b.classList.add('on'); answers[row.dataset.k] = b.textContent.trim();
    });
  });
});

(function(){
  var s = document.getElementById('sticky'), f = document.getElementById('form');
  function on(){ var r = f.getBoundingClientRect(); s.classList.toggle('show', r.bottom < 0 || (r.top > innerHeight && scrollY > 500)); }
  addEventListener('scroll', on, {passive: true}); on();
})();

function show(id){
  document.getElementById('leadForm').hidden = true;
  document.getElementById(id).hidden = false;
  document.getElementById('form').scrollIntoView({behavior: 'smooth', block: 'start'});
}

function qualifies(){
  for (var k in (RULES.mustAnswer || {})) if (answers[k] !== RULES.mustAnswer[k]) return false;
  if ((RULES.excludedResorts || []).indexOf(sel.value) !== -1) return false;
  return true;
}

document.getElementById('leadForm').addEventListener('submit', function(e){
  e.preventDefault();
  var err = document.getElementById('err'); err.textContent = '';
  var fn = document.getElementById('fn').value.trim(), ln = document.getElementById('ln').value.trim();
  var ph = document.getElementById('ph').value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  var em = document.getElementById('em').value.trim();
  if (!fn || !ln) return (err.textContent = 'Please enter your first and last name.');
  if (ph.length !== 10) return (err.textContent = 'Please enter a 10-digit US phone number.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(em)) return (err.textContent = 'Please enter a valid email address.');
  if (!answers.mortgage || !answers.misled) return (err.textContent = 'Please answer both Yes/No questions.');
  if (!sel.value) return (err.textContent = 'Please select your resort.');
  if (!document.getElementById('consentBox').checked) return (err.textContent = 'Please tick the box so a case manager can contact you.');

  if (!qualifies()) return show('nq');

  document.getElementById('fnOut').textContent = fn;
  if (!ENDPOINT) { document.getElementById('previewNote').hidden = false; return show('done'); }

  var btn = document.getElementById('submitBtn'); btn.disabled = true; btn.textContent = 'SENDING…';
  var fd = new FormData();
  fd.set('secret', LEAD_SECRET);
  fd.set('first_name', fn); fd.set('last_name', ln); fd.set('phone', ph); fd.set('email', em);
  fd.set('mortgage', answers.mortgage); fd.set('misled', answers.misled); fd.set('resort', sel.value);
  fd.set('consent_text', document.getElementById('consentText').textContent.replace(/\s+/g, ' ').trim());
  fd.set('consent_at', new Date().toISOString());
  fd.set('trustedform', (document.querySelector('[name="xxTrustedFormCertUrl"]') || {}).value || '');
  Object.keys(source).forEach(function(k){ fd.set('src_' + k, source[k]); });
  fd.set('page_url', location.href.slice(0, 500));
  fd.set('user_agent', navigator.userAgent.slice(0, 300));

  var finished = false;
  function finish(ok){
    if (finished) return; finished = true;
    if (ok) {
      /* For the media buyer's tag manager: one event per qualified lead. */
      window.dataLayer = window.dataLayer || [];
      dataLayer.push({event: 'timeshare_lead_submitted', resort: sel.value});
      if (GADS_SEND_TO && window.gtag) gtag('event', 'conversion', {send_to: GADS_SEND_TO});
    }
    show('done');
  }
  var t = setTimeout(function(){ finish(true); }, 9000);
  fetch(ENDPOINT, {method: 'POST', body: fd})
    .then(function(r){ return r.json(); })
    .then(function(j){ clearTimeout(t); finish(!!(j && j.ok)); })
    .catch(function(){
      clearTimeout(t); if (finished) return;
      btn.disabled = false; btn.textContent = 'SUBMIT';
      err.textContent = 'Sorry, that did not go through. Please check your connection and try again.';
    });
});
</script>
