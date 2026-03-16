/* main.js — Shared JS for Ocean Hazard Platform */

// Live Clock
function updateClock() {
  const el = document.getElementById('clock');
  if (el) el.textContent = new Date().toTimeString().slice(0, 8);
}
updateClock();
setInterval(updateClock, 1000);

// Sidebar active link (highlight current page)
(function () {
  const path = window.location.pathname;
  document.querySelectorAll('.sidebar-nav a').forEach(link => {
    const href = link.getAttribute('href');
    if (href && path.endsWith(href.split('/').pop())) {
      link.classList.add('active');
    }
  });
})();

// Refresh button spin
const refreshBtn = document.getElementById('refreshBtn');
if (refreshBtn) {
  refreshBtn.addEventListener('click', () => {
    const icon = refreshBtn.querySelector('i');
    if (icon) {
      icon.style.transition = 'transform 0.6s ease';
      icon.style.transform  = 'rotate(360deg)';
      setTimeout(() => { icon.style.transition = ''; icon.style.transform = ''; }, 700);
    }
    setTimeout(() => location.reload(), 400);
  });
}

// Dismiss alert banner
const dismissBtn = document.getElementById('dismissAlert');
if (dismissBtn) {
  dismissBtn.addEventListener('click', () => {
    const banner = document.getElementById('alertBanner');
    if (banner) banner.style.display = 'none';
  });
}

// Auto-hide flash messages after 4s
setTimeout(() => {
  const flash = document.querySelector('.success-box');
  if (flash) flash.style.display = 'none';
}, 4000);
