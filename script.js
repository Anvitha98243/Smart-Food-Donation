/* Shared front-end JS for all pages:
  - menu toggle
  - local demo orphanage data
  - donation/contact/login handlers (localStorage demo)
  - orphanage rendering and distance filtering (Haversine)
  - Leaflet map integration for nearby page
*/

const ORPHANAGES_KEY = 'sfd_orphanages_demo_v1';
const DONATIONS_KEY = 'sfd_donations_demo_v1';
const USERS_KEY = 'sfd_users_demo_v1';

/* --------------------------
   Utility & demo data
   -------------------------- */
function seedOrphanagesIfNeeded() {
  try {
    const raw = localStorage.getItem(ORPHANAGES_KEY);
    if (!raw) {
      const sample = [
        { id:1, name:"Sunshine Orphanage", city:"Hyderabad", lat:17.4350, lon:78.4987, contact:"+91 9876543210", verified:true },
        { id:2, name:"Helping Hands Old Age Home", city:"Secunderabad", lat:17.4165, lon:78.4504, contact:"+91 9123456789", verified:true },
        { id:3, name:"Hope Foundation", city:"Gachibowli", lat:17.4250, lon:78.3910, contact:"+91 9988776655", verified:true },
        { id:4, name:"Little Stars Orphanage", city:"Madhapur", lat:17.4435, lon:78.3918, contact:"+91 9000001111", verified:false },
        { id:5, name:"Silver Care Home", city:"Kondapur", lat:17.4380, lon:78.3890, contact:"+91 9000002222", verified:false }
      ];
      localStorage.setItem(ORPHANAGES_KEY, JSON.stringify(sample));
    }
  } catch(e){ console.error(e); }
}

/* Haversine distance (km) */
function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = d => d * Math.PI / 180;
  const R = 6371; // km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return +(R * c).toFixed(3);
}

/* Load orphanages from storage */
function getOrphanages() {
  try {
    const raw = localStorage.getItem(ORPHANAGES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch(e){ return []; }
}

/* Render preview on home */
function renderOrphanagePreview(containerId, max = 3) {
  seedOrphanagesIfNeeded();
  const arr = getOrphanages().slice(0, max);
  const cont = document.getElementById(containerId);
  if (!cont) return;
  cont.innerHTML = '';
  arr.forEach(o => {
    const div = document.createElement('div');
    div.className = 'orphanage-card';
    div.innerHTML = `<h3>${o.name}${o.verified? ' ✅':''}</h3>
      <p>${o.city}</p>
      <p class="muted">${o.contact}</p>`;
    cont.appendChild(div);
  });
}

/* Render full list */
function renderFullOrphanageList(containerId, userLat=null, userLon=null, maxDistanceKm=null) {
  seedOrphanagesIfNeeded();
  const arr = getOrphanages();
  const cont = document.getElementById(containerId);
  if (!cont) return;
  cont.innerHTML = '';
  const items = arr.map(o => {
    if (userLat!=null && userLon!=null) {
      o._distance = haversineKm(userLat, userLon, o.lat, o.lon);
    } else { o._distance = null; }
    return o;
  }).filter(o => (maxDistanceKm && o._distance!=null) ? o._distance <= maxDistanceKm : true)
    .sort((a,b) => (a._distance==null? Infinity:a._distance) - (b._distance==null? Infinity:b._distance));

  items.forEach(o => {
    const card = document.createElement('div');
    card.className = 'orphanage-card';
    card.innerHTML = `<h3>${o.name}${o.verified? ' ✅':''}</h3>
      <p>${o.city} ${o._distance!=null ? `• ${o._distance} km` : ''}</p>
      <p class="muted">${o.contact}</p>
      <div style="margin-top:8px;"><button class="btn small" onclick="openDirections(${o.lat},${o.lon})">Get Directions</button></div>`;
    cont.appendChild(card);
  });
}

/* open directions in Google Maps tab */
function openDirections(lat, lon) {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
  window.open(url, '_blank');
}

/* populate select on donate page */
function populateOrphanageSelect(selectId) {
  seedOrphanagesIfNeeded();
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const arr = getOrphanages();
  arr.forEach(o => {
    const opt = document.createElement('option');
    opt.value = o.id;
    opt.textContent = `${o.name} — ${o.city}`;
    sel.appendChild(opt);
  });
}

/* Use location for donation: store in a temp field */
function useLocationForDonation(statusId) {
  const status = document.getElementById(statusId);
  if (!navigator.geolocation) {
    status.textContent = 'Geolocation not supported';
    return;
  }
  status.textContent = 'Locating…';
  navigator.geolocation.getCurrentPosition((pos) => {
    const lat = pos.coords.latitude.toFixed(6);
    const lon = pos.coords.longitude.toFixed(6);
    status.textContent = `Located (${lat}, ${lon}) — will include on donation (demo)`;
    // store temporary
    sessionStorage.setItem('sfd_donor_lat', lat);
    sessionStorage.setItem('sfd_donor_lon', lon);
  }, (err) => {
    console.warn(err);
    status.textContent = 'Location denied or failed';
  }, { timeout: 15000 });
}

/* Submit donation form (demo: save to localStorage) */
function submitDonationForm() {
  const name = document.getElementById('donor-name').value.trim();
  const phone = document.getElementById('donor-phone').value.trim();
  const food = document.getElementById('food-type').value.trim();
  const qty = document.getElementById('quantity').value.trim();
  const pickup = document.getElementById('pickup').value;
  const target = document.getElementById('target').value;
  if (!name || !phone || !food || !qty) {
    alert('Please complete required fields.');
    return;
  }
  const donation = {
    id: Date.now(),
    name, phone, food, qty, pickup, target,
    lat: sessionStorage.getItem('sfd_donor_lat') || null,
    lon: sessionStorage.getItem('sfd_donor_lon') || null,
    createdAt: new Date().toISOString(),
    status: 'pending'
  };
  let arr = JSON.parse(localStorage.getItem(DONATIONS_KEY) || '[]');
  arr.unshift(donation);
  localStorage.setItem(DONATIONS_KEY, JSON.stringify(arr));
  // show success
  const success = document.getElementById('donation-success');
  if (success) { success.hidden = false; setTimeout(()=> success.hidden = true, 5000); }
  // clear form
  document.getElementById('donate-form').reset();
  sessionStorage.removeItem('sfd_donor_lat'); sessionStorage.removeItem('sfd_donor_lon');
}

/* Contact form demo */
function submitContactForm() {
  const name = document.getElementById('cname').value.trim();
  const email = document.getElementById('cemail').value.trim();
  const msg = document.getElementById('cmessage').value.trim();
  if(!name || !email || !msg) {
    alert('Please complete all fields.');
    return;
  }
  // simple persistence for demo
  const item = { id: Date.now(), name, email, msg, createdAt: new Date().toISOString() };
  let arr = JSON.parse(localStorage.getItem('sfd_contacts_demo') || '[]');
  arr.unshift(item);
  localStorage.setItem('sfd_contacts_demo', JSON.stringify(arr));
  const success = document.getElementById('contact-success');
  if(success){ success.hidden=false; setTimeout(()=> success.hidden=true,4000); }
  document.getElementById('contact-form').reset();
}

/* Fake login (client-only demo) */
function fakeLogin() {
  const email = document.getElementById('email').value.trim();
  const role = document.getElementById('role').value;
  if (!email) { alert('Enter your email'); return; }
  const user = { id: Date.now(), email, role, loggedAt: new Date().toISOString() };
  localStorage.setItem(USERS_KEY, JSON.stringify(user));
  alert(`Logged in as ${role} (demo).`);
  // redirect to dashboard mock or home
  window.location.href = 'index.html';
}

/* Filter orphanages using user's location */
function filterOrphanagesByLocation(container, maxDistanceKm=5) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      alert('Geolocation not supported in your browser.');
      return resolve();
    }
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude, lon = pos.coords.longitude;
      renderFullOrphanageList(container.id || container, lat, lon, maxDistanceKm);
      resolve();
    }, (err) => {
      alert('Location access denied or failed.');
      resolve();
    }, { timeout: 15000 });
  });
}

/* Open mobile menu */
function initMenuToggle() {
  const btn = document.querySelector('.hamburger');
  const nav = document.querySelector('.nav-links');
  btn && btn.addEventListener('click', () => {
    if (nav.style.display === 'flex') nav.style.display = 'none';
    else nav.style.display = 'flex';
  });
}

/* --------------------------
   Leaflet map: nearby page
   -------------------------- */
let mapInstance = null;
function launchNearbyMap(useBrowserLocation=true, sampleLat=null, sampleLon=null) {
  seedOrphanagesIfNeeded();
  const orphanages = getOrphanages();
  const radiusKm = parseFloat(document.getElementById('radius-select')?.value || 5);

  function initMap(centerLat, centerLon) {
    // remove existing map if any
    if (mapInstance) {
      try { mapInstance.remove(); } catch(e) {}
      mapInstance = null;
    }
    mapInstance = L.map('map').setView([centerLat, centerLon], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(mapInstance);
    // user marker
    const you = L.circleMarker([centerLat, centerLon], { radius:8, color:'blue', fillColor:'blue', fillOpacity:1 }).addTo(mapInstance).bindPopup('You are here').openPopup();
    // radius circle
    L.circle([centerLat, centerLon], { radius: radiusKm*1000, color:'green', fillOpacity:0.06 }).addTo(mapInstance);

    orphanages.forEach(o => {
      const dist = haversineKm(centerLat, centerLon, o.lat, o.lon);
      const inside = dist <= radiusKm;
      const marker = L.marker([o.lat, o.lon], {
        title: o.name,
        opacity: inside ? 1 : 0.6
      }).addTo(mapInstance);
      marker.bindPopup(`<b>${o.name}</b><br>${o.city}<br>${dist.toFixed(2)} km away<br><small class="muted">${o.contact}</small><br>
        <div style="margin-top:6px;"><a target="_blank" href="https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lon}">Get Directions</a></div>`);
    });
  }

  if (useBrowserLocation && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition((pos) => {
      initMap(pos.coords.latitude, pos.coords.longitude);
    }, (err) => {
      alert('Location denied — using sample location (Hyderabad).');
      initMap(sampleLat || 17.3850, sampleLon || 78.4867);
    }, { timeout: 15000 });
  } else {
    // use sample if provided or center at first orphanage
    if (sampleLat && sampleLon) initMap(sampleLat, sampleLon);
    else if (orphanages.length) initMap(orphanages[0].lat, orphanages[0].lon);
    else initMap(17.3850, 78.4867);
  }
}

/* --------------------------
   Page boot
   -------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  initMenuToggle();
  seedOrphanagesIfNeeded();

  // set active nav link
  const loc = window.location.pathname.split('/').pop();
  document.querySelectorAll('.nav-links a').forEach(a => {
    if (a.getAttribute('href') === loc || (loc === '' && a.getAttribute('href') === 'index.html')) {
      a.style.boxShadow = 'inset 0 -3px 0 rgba(255,255,255,0.12)';
      a.style.borderRadius = '6px';
    }
  });
});
