(function () {
  'use strict';

  // ─── State ───────────────────────────────────────────────
  const State = {
    activeRegion: 'all',
    searchQuery: '',
    activeMallId: null,
    wishlist: [],
    markers: {},
    markerCluster: null,
    heatLayer: null,
    heatmapActive: false,
    galleryIndex: 0,
    galleryList: [],
    showingWishlist: false,
    showingGallery: false,
    map: null,
    _toastTimer: null,
    _searchTimer: null,
  };

  // ─── DOM Cache ────────────────────────────────────────────
  const D = {};

  function initDOM() {
    D.searchInput       = document.getElementById('search-input');
    D.searchClear       = document.getElementById('search-clear');
    D.filterBar         = document.querySelector('.filter-bar');
    D.badgeCount        = document.getElementById('badge-count');
    D.detailPanel       = document.getElementById('detail-panel');
    D.panelClose        = document.getElementById('panel-close');
    D.panelPhoto        = document.getElementById('panel-photo');
    D.panelRegionTag    = document.getElementById('panel-region-tag');
    D.panelName         = document.getElementById('panel-name');
    D.panelNameCh       = document.getElementById('panel-name-ch');
    D.panelLocation     = document.getElementById('panel-location');
    D.panelYear         = document.getElementById('panel-year');
    D.panelDescription  = document.getElementById('panel-description');
    D.panelHighlights   = document.getElementById('panel-highlights-list');
    D.panelWebsite      = document.getElementById('panel-website');
    D.btnHeart          = document.getElementById('btn-heart');
    D.wishlistOverlay   = document.getElementById('wishlist-overlay');
    D.wishlistGrid      = document.getElementById('wishlist-grid');
    D.wishlistEmpty     = document.getElementById('wishlist-empty');
    D.wishlistCount     = document.getElementById('wishlist-count');
    D.btnWishlistToggle = document.getElementById('btn-wishlist-toggle');
    D.btnWishlistClose  = document.getElementById('btn-wishlist-close');
    D.btnHeatmap        = document.getElementById('btn-heatmap');
    D.btnGallery        = document.getElementById('btn-gallery');
    D.btnSurprise       = document.getElementById('btn-surprise');
    D.galleryOverlay    = document.getElementById('gallery-overlay');
    D.galleryClose      = document.getElementById('gallery-close');
    D.gallerySlide      = document.getElementById('gallery-slide');
    D.galleryIllust     = document.getElementById('gallery-illustration');
    D.galleryCounter    = document.getElementById('gallery-counter');
    D.galleryRegionTag  = document.getElementById('gallery-region-tag');
    D.galleryName       = document.getElementById('gallery-name');
    D.galleryNameCh     = document.getElementById('gallery-name-ch');
    D.galleryCity       = document.getElementById('gallery-city');
    D.galleryDesc       = document.getElementById('gallery-desc');
    D.galleryGoto       = document.getElementById('gallery-goto');
    D.galleryPrev       = document.getElementById('gallery-prev');
    D.galleryNext       = document.getElementById('gallery-next');
    D.galleryDots       = document.getElementById('gallery-dots');
    D.toast             = document.getElementById('toast');
  }

  // ─── Init ─────────────────────────────────────────────────
  function init() {
    initDOM();
    loadWishlist();
    initMap();
    createMarkers();
    bindEvents();
    updateBadge();
    updateWishlistCount();
    updatePillCounts();
  }

  document.addEventListener('DOMContentLoaded', init);

  // ─── Map Setup ────────────────────────────────────────────
  function initMap() {
    State.map = L.map('map', {
      center: [25, 15],
      zoom: 2,
      minZoom: 2,
      maxZoom: 18,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(State.map);

    L.control.zoom({ position: 'bottomright' }).addTo(State.map);

    State.markerCluster = L.markerClusterGroup({
      maxClusterRadius: 55,
      iconCreateFunction: createClusterIcon,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
    });

    State.map.addLayer(State.markerCluster);
  }

  // ─── Cluster Icon ─────────────────────────────────────────
  function createClusterIcon(cluster) {
    return L.divIcon({
      html: `<div class="cluster-icon">${cluster.getChildCount()}</div>`,
      className: '',
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });
  }

  // ─── Marker Icon ──────────────────────────────────────────
  function createMarkerIcon(mall, isActive) {
    const isWishlisted = State.wishlist.includes(mall.id);
    const mainColor  = isActive ? '#e2c47a' : '#c9a84c';
    const glowOp     = isActive ? '0.55' : '0.30';
    const scale      = isActive ? 'scale(1.25)' : 'scale(1)';

    const heartPath = isWishlisted
      ? `<path d="M14 10.5c-0.9-1.7-3.5-1.7-3.5 0.6 0 1.7 3.5 4 3.5 4s3.5-2.3 3.5-4c0-2.3-2.6-2.3-3.5-0.6z" fill="#c94040" stroke="none"/>`
      : '';

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36" style="transform:${scale};transition:transform 280ms;filter:drop-shadow(0 0 ${isActive ? '10px' : '5px'} rgba(201,168,76,${glowOp}))">
      <path d="M14 0C6.27 0 0 6.27 0 14c0 9.33 14 22 14 22S28 23.33 28 14C28 6.27 21.73 0 14 0z" fill="${mainColor}"/>
      <circle cx="14" cy="14" r="5.5" fill="#0e0d0b"/>
      ${heartPath}
    </svg>`;

    return L.divIcon({
      html: `<div class="mall-marker" data-id="${mall.id}">${svg}</div>`,
      className: '',
      iconSize: [28, 36],
      iconAnchor: [14, 36],
      popupAnchor: [0, -38],
    });
  }

  // ─── Create All Markers ───────────────────────────────────
  function createMarkers() {
    window.MALL_DATA.forEach(mall => {
      const marker = L.marker([mall.lat, mall.lng], {
        icon: createMarkerIcon(mall, false),
        title: mall.name,
      });

      marker.on('click', () => openPanel(mall.id));

      marker.bindTooltip(
        `<strong>${mall.name}</strong><span>${mall.nameCh} · ${mall.city}</span>`,
        { direction: 'top', offset: [0, -32], className: 'mall-tooltip', opacity: 1 }
      );

      State.markers[mall.id] = marker;
      State.markerCluster.addLayer(marker);
    });
  }

  // ─── Heatmap ──────────────────────────────────────────────
  function toggleHeatmap() {
    State.heatmapActive = !State.heatmapActive;
    D.btnHeatmap.classList.toggle('active', State.heatmapActive);

    if (State.heatmapActive) {
      State.map.removeLayer(State.markerCluster);

      const points = window.MALL_DATA
        .filter(mall => {
          const rm = State.activeRegion === 'all' || mall.region === State.activeRegion;
          const q  = State.searchQuery.toLowerCase();
          const sm = !q || mall.name.toLowerCase().includes(q) || mall.city.toLowerCase().includes(q) || mall.country.toLowerCase().includes(q);
          return rm && sm;
        })
        .map(mall => [mall.lat, mall.lng, 1.0]);

      State.heatLayer = L.heatLayer(points, {
        radius: 45,
        blur: 30,
        maxZoom: 10,
        max: 1.0,
        gradient: {
          0.2: '#3d2a00',
          0.45: '#8a6530',
          0.65: '#c9a84c',
          0.85: '#e2c47a',
          1.0:  '#fff8e0',
        },
      });

      State.heatLayer.addTo(State.map);

      if (State.activeMallId) closePanel();
    } else {
      if (State.heatLayer) {
        State.map.removeLayer(State.heatLayer);
        State.heatLayer = null;
      }
      State.map.addLayer(State.markerCluster);
    }
  }

  // ─── Panel ────────────────────────────────────────────────
  function openPanel(mallId) {
    const mall = window.MALL_DATA.find(m => m.id === mallId);
    if (!mall) return;

    if (State.activeMallId && State.markers[State.activeMallId]) {
      const prev = window.MALL_DATA.find(m => m.id === State.activeMallId);
      if (prev) State.markers[State.activeMallId].setIcon(createMarkerIcon(prev, false));
    }

    State.activeMallId = mallId;
    State.markers[mallId].setIcon(createMarkerIcon(mall, true));

    D.panelPhoto.setAttribute('data-region', mall.region);
    D.panelRegionTag.textContent = regionLabel(mall.region);
    D.panelName.textContent = mall.name;
    D.panelNameCh.textContent = mall.nameCh;
    D.panelLocation.textContent = `${mall.city}，${mall.country}`;
    D.panelYear.querySelector('span').textContent = `創立於 ${mall.established} 年`;
    D.panelDescription.textContent = mall.description;
    D.panelWebsite.href = mall.website;

    D.panelHighlights.innerHTML = mall.highlights
      .map(h => `<li class="highlight-tag">${h}</li>`)
      .join('');

    const wishlisted = State.wishlist.includes(mallId);
    D.btnHeart.classList.toggle('wishlisted', wishlisted);
    D.btnHeart.setAttribute('aria-pressed', String(wishlisted));

    D.detailPanel.classList.add('panel-open');
    D.detailPanel.setAttribute('aria-hidden', 'false');

    // Pan map, offset for panel width on desktop
    if (window.innerWidth > 768) {
      const targetPt = State.map.project([mall.lat, mall.lng], State.map.getZoom());
      targetPt.x += 210;
      State.map.panTo(State.map.unproject(targetPt, State.map.getZoom()), { animate: true, duration: 0.6 });
    } else {
      State.map.panTo([mall.lat, mall.lng], { animate: true, duration: 0.6 });
    }
  }

  function closePanel() {
    D.detailPanel.classList.remove('panel-open');
    D.detailPanel.setAttribute('aria-hidden', 'true');

    if (State.activeMallId) {
      const mall = window.MALL_DATA.find(m => m.id === State.activeMallId);
      if (mall) State.markers[State.activeMallId].setIcon(createMarkerIcon(mall, false));
      State.activeMallId = null;
    }
  }

  // ─── Filters ──────────────────────────────────────────────
  function applyFilters() {
    const query = State.searchQuery.toLowerCase().trim();
    let count = 0;
    const heatPoints = [];

    window.MALL_DATA.forEach(mall => {
      const regionMatch  = State.activeRegion === 'all' || mall.region === State.activeRegion;
      const searchMatch  = !query ||
        mall.name.toLowerCase().includes(query) ||
        mall.nameCh.includes(query) ||
        mall.city.toLowerCase().includes(query) ||
        mall.country.toLowerCase().includes(query);
      const visible = regionMatch && searchMatch;

      const marker = State.markers[mall.id];
      if (visible) {
        if (!State.heatmapActive && !State.markerCluster.hasLayer(marker)) {
          State.markerCluster.addLayer(marker);
        }
        heatPoints.push([mall.lat, mall.lng, 1.0]);
        count++;
      } else {
        if (!State.heatmapActive) {
          State.markerCluster.removeLayer(marker);
        }
      }
    });

    // Update heatmap if active
    if (State.heatmapActive && State.heatLayer) {
      State.heatLayer.setLatLngs(heatPoints);
    }

    // Close panel if filtered out
    if (State.activeMallId) {
      const m = window.MALL_DATA.find(x => x.id === State.activeMallId);
      if (m) {
        const rm = State.activeRegion === 'all' || m.region === State.activeRegion;
        const sm = !query || m.name.toLowerCase().includes(query) || m.nameCh.includes(query) || m.city.toLowerCase().includes(query);
        if (!rm || !sm) closePanel();
      }
    }

    updateBadge(count);
    updatePillCounts();
  }

  // ─── Surprise Me ─────────────────────────────────────────
  function surpriseMe() {
    const visible = window.MALL_DATA.filter(mall => {
      return State.activeRegion === 'all' || mall.region === State.activeRegion;
    });
    if (!visible.length) return;

    const pick = visible[Math.floor(Math.random() * visible.length)];

    State.map.flyTo([pick.lat, pick.lng], 14, { duration: 1.8 });

    setTimeout(() => {
      openPanel(pick.id);
      const el = document.querySelector(`.mall-marker[data-id="${pick.id}"]`);
      if (el) {
        el.classList.remove('marker-pulse');
        void el.offsetWidth;
        el.classList.add('marker-pulse');
        el.addEventListener('animationend', () => el.classList.remove('marker-pulse'), { once: true });
      }
    }, 1600);
  }

  // ─── Wishlist ─────────────────────────────────────────────
  function loadWishlist() {
    try { State.wishlist = JSON.parse(localStorage.getItem('mall_wishlist')) || []; }
    catch { State.wishlist = []; }
  }

  function saveWishlist() {
    localStorage.setItem('mall_wishlist', JSON.stringify(State.wishlist));
  }

  function toggleWishlist(mallId) {
    const idx = State.wishlist.indexOf(mallId);
    if (idx === -1) {
      State.wishlist.push(mallId);
      showToast('已加入願望清單 ♥');
    } else {
      State.wishlist.splice(idx, 1);
      showToast('已從清單移除');
    }
    saveWishlist();
    updateWishlistCount();

    const mall = window.MALL_DATA.find(m => m.id === mallId);
    if (mall) State.markers[mallId].setIcon(createMarkerIcon(mall, State.activeMallId === mallId));

    const wishlisted = State.wishlist.includes(mallId);
    D.btnHeart.classList.toggle('wishlisted', wishlisted);
    D.btnHeart.setAttribute('aria-pressed', String(wishlisted));

    if (State.showingWishlist) renderWishlistOverlay();
  }

  function updateWishlistCount() {
    const n = State.wishlist.length;
    D.wishlistCount.textContent = n;
    D.wishlistCount.hidden = n === 0;
  }

  function renderWishlistOverlay() {
    const items = window.MALL_DATA.filter(m => State.wishlist.includes(m.id));
    D.wishlistEmpty.hidden = items.length > 0;
    D.wishlistGrid.innerHTML = items.map(mall => `
      <div class="wishlist-card" data-id="${mall.id}" role="button" tabindex="0" aria-label="${mall.name} — 查看地圖">
        <div class="wishlist-card-photo" data-region="${mall.region}"></div>
        <div class="wishlist-card-body">
          <span class="wishlist-card-region">${regionLabel(mall.region)}</span>
          <h3 class="wishlist-card-name">${mall.name}</h3>
          <p class="wishlist-card-city">${mall.nameCh} · ${mall.city}</p>
        </div>
        <button class="wishlist-card-remove" data-id="${mall.id}" aria-label="移除 ${mall.name}">✕</button>
      </div>
    `).join('');
  }

  // ─── Gallery ──────────────────────────────────────────────
  const REGION_COLORS = {
    europe:       { bg: '#1a1830', accent: '#b8c4e8', silhouette: '#9aa8d0' },
    americas:     { bg: '#0e2018', accent: '#a8c8b0', silhouette: '#7aaa88' },
    asia:         { bg: '#2a1010', accent: '#e8b8b8', silhouette: '#d09090' },
    'middle-east':{ bg: '#1a1a08', accent: '#e8d8a0', silhouette: '#d4b84a' },
  };

  // Simplified SVG building silhouettes per region aesthetic
  const ILLUSTRATIONS = {
    europe: (name) => `
      <svg viewBox="0 0 280 320" xmlns="http://www.w3.org/2000/svg" width="280" height="320">
        <rect width="280" height="320" fill="#1a1830"/>
        <rect x="40" y="200" width="200" height="100" fill="#2d2a50"/>
        <rect x="60" y="160" width="160" height="50" fill="#38356a"/>
        <rect x="80" y="120" width="120" height="50" fill="#44408a"/>
        <rect x="100" y="80" width="80" height="50" fill="#5050a0"/>
        <!-- dome -->
        <ellipse cx="140" cy="80" rx="40" ry="25" fill="#6060b8"/>
        <!-- windows row 1 -->
        <rect x="70" y="210" width="18" height="28" rx="9" fill="#9aa8d0" opacity="0.7"/>
        <rect x="100" y="210" width="18" height="28" rx="9" fill="#9aa8d0" opacity="0.7"/>
        <rect x="130" y="210" width="18" height="28" rx="9" fill="#9aa8d0" opacity="0.7"/>
        <rect x="160" y="210" width="18" height="28" rx="9" fill="#9aa8d0" opacity="0.7"/>
        <rect x="190" y="210" width="18" height="28" rx="9" fill="#9aa8d0" opacity="0.7"/>
        <!-- windows row 2 -->
        <rect x="90" y="168" width="14" height="22" rx="7" fill="#b8c4e8" opacity="0.5"/>
        <rect x="120" y="168" width="14" height="22" rx="7" fill="#b8c4e8" opacity="0.5"/>
        <rect x="150" y="168" width="14" height="22" rx="7" fill="#b8c4e8" opacity="0.5"/>
        <!-- gold trim -->
        <rect x="40" y="198" width="200" height="3" fill="#c9a84c" opacity="0.6"/>
        <rect x="60" y="158" width="160" height="3" fill="#c9a84c" opacity="0.5"/>
        <!-- stars -->
        <circle cx="30" cy="30" r="1.5" fill="white" opacity="0.4"/>
        <circle cx="60" cy="15" r="1" fill="white" opacity="0.3"/>
        <circle cx="250" cy="40" r="1.5" fill="white" opacity="0.4"/>
        <circle cx="230" cy="20" r="1" fill="white" opacity="0.3"/>
      </svg>`,

    americas: (name) => `
      <svg viewBox="0 0 280 320" xmlns="http://www.w3.org/2000/svg" width="280" height="320">
        <rect width="280" height="320" fill="#0e2018"/>
        <!-- skyscraper grid -->
        <rect x="30" y="60" width="60" height="260" fill="#153024"/>
        <rect x="35" y="40" width="50" height="30" fill="#1a3a2c"/>
        <!-- glass facade windows -->
        <rect x="38" y="68" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.5"/>
        <rect x="62" y="68" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.5"/>
        <rect x="38" y="100" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.4"/>
        <rect x="62" y="100" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.4"/>
        <rect x="38" y="132" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.4"/>
        <rect x="62" y="132" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.4"/>
        <rect x="38" y="164" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.35"/>
        <rect x="62" y="164" width="16" height="20" rx="2" fill="#7aaa88" opacity="0.35"/>
        <!-- second building -->
        <rect x="110" y="100" width="80" height="220" fill="#1f3828"/>
        <rect x="115" y="108" width="20" height="26" rx="2" fill="#a8c8b0" opacity="0.4"/>
        <rect x="145" y="108" width="20" height="26" rx="2" fill="#a8c8b0" opacity="0.4"/>
        <rect x="115" y="148" width="20" height="26" rx="2" fill="#a8c8b0" opacity="0.35"/>
        <rect x="145" y="148" width="20" height="26" rx="2" fill="#a8c8b0" opacity="0.35"/>
        <rect x="115" y="188" width="20" height="26" rx="2" fill="#a8c8b0" opacity="0.3"/>
        <rect x="145" y="188" width="20" height="26" rx="2" fill="#a8c8b0" opacity="0.3"/>
        <!-- third building -->
        <rect x="210" y="140" width="50" height="180" fill="#162a20"/>
        <rect x="216" y="150" width="14" height="18" rx="2" fill="#7aaa88" opacity="0.4"/>
        <rect x="236" y="150" width="14" height="18" rx="2" fill="#7aaa88" opacity="0.4"/>
        <rect x="216" y="180" width="14" height="18" rx="2" fill="#7aaa88" opacity="0.3"/>
        <rect x="236" y="180" width="14" height="18" rx="2" fill="#7aaa88" opacity="0.3"/>
        <!-- gold trim top -->
        <rect x="30" y="57" width="60" height="4" fill="#c9a84c" opacity="0.5"/>
        <rect x="110" y="97" width="80" height="4" fill="#c9a84c" opacity="0.4"/>
        <!-- stars -->
        <circle cx="260" cy="20" r="1.5" fill="white" opacity="0.3"/>
        <circle cx="20" cy="30" r="1" fill="white" opacity="0.4"/>
      </svg>`,

    asia: (name) => `
      <svg viewBox="0 0 280 320" xmlns="http://www.w3.org/2000/svg" width="280" height="320">
        <rect width="280" height="320" fill="#2a1010"/>
        <!-- pagoda-inspired tiered structure -->
        <rect x="90" y="270" width="100" height="50" fill="#3d1818"/>
        <polygon points="80,270 200,270 190,240 90,240" fill="#4d2020"/>
        <rect x="90" y="240" width="100" height="5" fill="#c9a84c" opacity="0.8"/>
        <!-- tier 2 -->
        <rect x="100" y="200" width="80" height="45" fill="#4a1c1c"/>
        <polygon points="90,200 190,200 180,175 100,175" fill="#5a2424"/>
        <rect x="100" y="200" width="80" height="4" fill="#c9a84c" opacity="0.7"/>
        <!-- tier 3 -->
        <rect x="112" y="140" width="56" height="40" fill="#542828"/>
        <polygon points="105,140 175,140 168,115 112,115" fill="#632e2e"/>
        <rect x="112" y="140" width="56" height="3" fill="#c9a84c" opacity="0.6"/>
        <!-- spire -->
        <line x1="140" y1="60" x2="140" y2="115" stroke="#c9a84c" stroke-width="3"/>
        <circle cx="140" cy="58" r="4" fill="#c9a84c"/>
        <!-- lanterns -->
        <ellipse cx="100" cy="260" rx="7" ry="9" fill="#c94040" opacity="0.7"/>
        <ellipse cx="180" cy="260" rx="7" ry="9" fill="#c94040" opacity="0.7"/>
        <!-- windows -->
        <rect x="110" y="250" width="12" height="16" rx="6" fill="#e8b8b8" opacity="0.5"/>
        <rect x="158" y="250" width="12" height="16" rx="6" fill="#e8b8b8" opacity="0.5"/>
        <rect x="116" y="210" width="10" height="14" rx="5" fill="#e8b8b8" opacity="0.45"/>
        <rect x="154" y="210" width="10" height="14" rx="5" fill="#e8b8b8" opacity="0.45"/>
        <!-- moon -->
        <circle cx="230" cy="40" r="16" fill="#3d1818"/>
        <circle cx="236" cy="36" r="16" fill="#2a1010"/>
        <circle cx="226" cy="38" r="2" fill="#e8d8c0" opacity="0.3"/>
      </svg>`,

    'middle-east': (name) => `
      <svg viewBox="0 0 280 320" xmlns="http://www.w3.org/2000/svg" width="280" height="320">
        <rect width="280" height="320" fill="#1a1a08"/>
        <!-- desert sky gradient simulation -->
        <rect x="0" y="0" width="280" height="160" fill="#1a1a08" opacity="0.5"/>
        <!-- main tower -->
        <rect x="110" y="80" width="60" height="240" fill="#2a2a10"/>
        <!-- tower top spire -->
        <polygon points="110,80 170,80 140,30" fill="#38380e"/>
        <line x1="140" y1="10" x2="140" y2="30" stroke="#e8d8a0" stroke-width="2"/>
        <polygon points="136,10 144,10 140,2" fill="#e8d8a0"/>
        <!-- facade diamond pattern -->
        <rect x="118" y="90" width="14" height="20" rx="1" fill="#3a3a18" transform="rotate(45 125 100)"/>
        <rect x="148" y="90" width="14" height="20" rx="1" fill="#3a3a18" transform="rotate(45 155 100)"/>
        <rect x="118" y="130" width="14" height="20" rx="1" fill="#3a3a18" transform="rotate(45 125 140)"/>
        <rect x="148" y="130" width="14" height="20" rx="1" fill="#3a3a18" transform="rotate(45 155 140)"/>
        <!-- arch entrance -->
        <path d="M 122 320 L 122 270 Q 140 248 158 270 L 158 320 Z" fill="#38380e"/>
        <!-- side buildings -->
        <rect x="50" y="160" width="50" height="160" fill="#242418"/>
        <path d="M 50 160 L 100 160 L 75 130 Z" fill="#2e2e12"/>
        <rect x="180" y="180" width="50" height="140" fill="#242418"/>
        <path d="M 180 180 L 230 180 L 205 148 Z" fill="#2e2e12"/>
        <!-- gold trim lines -->
        <rect x="110" y="78" width="60" height="3" fill="#c9a84c" opacity="0.7"/>
        <rect x="50" y="158" width="50" height="3" fill="#c9a84c" opacity="0.5"/>
        <rect x="180" y="178" width="50" height="3" fill="#c9a84c" opacity="0.5"/>
        <!-- crescent moon -->
        <circle cx="230" cy="35" r="14" fill="#2e2e10"/>
        <circle cx="236" cy="31" r="14" fill="#1a1a08"/>
        <!-- stars -->
        <polygon points="250,22 251.5,27 257,27 252.5,30 254,35 250,32 246,35 247.5,30 243,27 248.5,27" fill="#e8d8a0" opacity="0.6" transform="scale(0.6) translate(167,7)"/>
        <circle cx="40" cy="25" r="1.5" fill="white" opacity="0.4"/>
        <circle cx="260" cy="60" r="1" fill="white" opacity="0.3"/>
        <circle cx="20" cy="55" r="1" fill="white" opacity="0.3"/>
      </svg>`,
  };

  function getIllustration(mall) {
    const fn = ILLUSTRATIONS[mall.region] || ILLUSTRATIONS['europe'];
    return fn(mall.name);
  }

  function openGallery() {
    State.galleryList = [...window.MALL_DATA];
    State.galleryIndex = 0;
    State.showingGallery = true;

    // Build dots
    D.galleryDots.innerHTML = State.galleryList.map((_, i) =>
      `<button class="gallery-dot${i === 0 ? ' active' : ''}" data-i="${i}" aria-label="第 ${i+1} 間"></button>`
    ).join('');

    renderGallerySlide(0, false);

    D.galleryOverlay.hidden = false;
    requestAnimationFrame(() => D.galleryOverlay.classList.add('overlay-open'));
    D.btnGallery.classList.add('active');
  }

  function closeGallery() {
    State.showingGallery = false;
    D.galleryOverlay.classList.remove('overlay-open');
    D.btnGallery.classList.remove('active');
    setTimeout(() => { D.galleryOverlay.hidden = true; }, 300);
  }

  function renderGallerySlide(idx, animate) {
    const mall = State.galleryList[idx];
    if (!mall) return;

    const doRender = () => {
      D.galleryIllust.innerHTML = getIllustration(mall);
      D.galleryCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(State.galleryList.length).padStart(2, '0')}`;
      D.galleryRegionTag.textContent = regionLabel(mall.region);
      D.galleryName.textContent = mall.name;
      D.galleryNameCh.textContent = mall.nameCh;
      D.galleryCity.textContent = `${mall.city} · ${mall.country}`;
      D.galleryDesc.textContent = mall.description;

      // Update dots
      D.galleryDots.querySelectorAll('.gallery-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === idx);
      });

      if (animate) {
        D.gallerySlide.classList.add('slide-enter');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            D.gallerySlide.classList.remove('slide-enter');
          });
        });
      }
    };

    if (animate) {
      D.gallerySlide.classList.add('slide-exit');
      setTimeout(() => {
        D.gallerySlide.classList.remove('slide-exit');
        doRender();
      }, 280);
    } else {
      doRender();
    }
  }

  function galleryNav(dir) {
    const len = State.galleryList.length;
    State.galleryIndex = (State.galleryIndex + dir + len) % len;
    renderGallerySlide(State.galleryIndex, true);
  }

  // ─── Badge & Counts ───────────────────────────────────────
  function updateBadge(count) {
    if (count === undefined) count = window.MALL_DATA.length;
    document.getElementById('badge-count').textContent = count;
  }

  function updatePillCounts() {
    const q = State.searchQuery.toLowerCase();
    ['all', 'europe', 'americas', 'asia', 'middle-east'].forEach(region => {
      const el = document.querySelector(`.filter-pill[data-region="${region}"] .pill-count`);
      if (!el) return;
      const n = window.MALL_DATA.filter(m =>
        (region === 'all' || m.region === region) &&
        (!q || m.name.toLowerCase().includes(q) || m.nameCh.includes(q) || m.city.toLowerCase().includes(q) || m.country.toLowerCase().includes(q))
      ).length;
      el.textContent = n;
    });
  }

  // ─── Toast ────────────────────────────────────────────────
  function showToast(msg) {
    D.toast.textContent = msg;
    D.toast.hidden = false;
    D.toast.classList.add('toast-visible');
    clearTimeout(State._toastTimer);
    State._toastTimer = setTimeout(() => {
      D.toast.classList.remove('toast-visible');
      setTimeout(() => { D.toast.hidden = true; }, 300);
    }, 2400);
  }

  // ─── Helpers ──────────────────────────────────────────────
  const REGION_LABELS = {
    europe: '歐洲', americas: '美洲', asia: '亞洲', 'middle-east': '中東',
  };
  function regionLabel(r) { return REGION_LABELS[r] || r; }

  // ─── Events ───────────────────────────────────────────────
  function bindEvents() {
    // Filter pills
    D.filterBar.addEventListener('click', e => {
      const pill = e.target.closest('.filter-pill');
      if (!pill) return;
      D.filterBar.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      State.activeRegion = pill.dataset.region;
      applyFilters();
    });

    // Search
    D.searchInput.addEventListener('input', e => {
      clearTimeout(State._searchTimer);
      State._searchTimer = setTimeout(() => {
        State.searchQuery = e.target.value;
        D.searchClear.hidden = !e.target.value;
        applyFilters();
      }, 200);
    });

    D.searchClear.addEventListener('click', () => {
      D.searchInput.value = '';
      State.searchQuery = '';
      D.searchClear.hidden = true;
      applyFilters();
      D.searchInput.focus();
    });

    // Panel close
    D.panelClose.addEventListener('click', closePanel);
    State.map.on('click', closePanel);

    // Heart
    D.btnHeart.addEventListener('click', () => {
      if (State.activeMallId) toggleWishlist(State.activeMallId);
    });

    // Surprise
    D.btnSurprise.addEventListener('click', surpriseMe);

    // Heatmap toggle
    D.btnHeatmap.addEventListener('click', toggleHeatmap);

    // Gallery
    D.btnGallery.addEventListener('click', openGallery);
    D.galleryClose.addEventListener('click', closeGallery);
    D.galleryPrev.addEventListener('click', () => galleryNav(-1));
    D.galleryNext.addEventListener('click', () => galleryNav(1));

    D.galleryGoto.addEventListener('click', () => {
      const mall = State.galleryList[State.galleryIndex];
      if (!mall) return;
      closeGallery();
      setTimeout(() => {
        State.map.flyTo([mall.lat, mall.lng], 14, { duration: 1.5 });
        setTimeout(() => openPanel(mall.id), 1300);
      }, 350);
    });

    D.galleryDots.addEventListener('click', e => {
      const dot = e.target.closest('.gallery-dot');
      if (!dot) return;
      State.galleryIndex = parseInt(dot.dataset.i, 10);
      renderGallerySlide(State.galleryIndex, true);
    });

    // Wishlist
    D.btnWishlistToggle.addEventListener('click', () => {
      State.showingWishlist = true;
      renderWishlistOverlay();
      D.wishlistOverlay.hidden = false;
      requestAnimationFrame(() => D.wishlistOverlay.classList.add('overlay-open'));
    });

    D.btnWishlistClose.addEventListener('click', () => {
      State.showingWishlist = false;
      D.wishlistOverlay.classList.remove('overlay-open');
      setTimeout(() => { D.wishlistOverlay.hidden = true; }, 300);
    });

    D.wishlistGrid.addEventListener('click', e => {
      const removeBtn = e.target.closest('.wishlist-card-remove');
      const card = e.target.closest('.wishlist-card[data-id]');

      if (removeBtn) {
        e.stopPropagation();
        toggleWishlist(removeBtn.dataset.id);
        return;
      }
      if (card) {
        const mall = window.MALL_DATA.find(m => m.id === card.dataset.id);
        if (!mall) return;
        D.btnWishlistClose.click();
        setTimeout(() => {
          State.map.flyTo([mall.lat, mall.lng], 13, { duration: 1.5 });
          setTimeout(() => openPanel(mall.id), 1300);
        }, 350);
      }
    });

    // Keyboard
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (State.showingGallery) { closeGallery(); return; }
        if (!D.wishlistOverlay.hidden) { D.btnWishlistClose.click(); return; }
        closePanel();
      }
      if (State.showingGallery) {
        if (e.key === 'ArrowLeft')  galleryNav(-1);
        if (e.key === 'ArrowRight') galleryNav(1);
      }
    });
  }

})();
