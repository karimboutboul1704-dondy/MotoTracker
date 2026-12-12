const STORAGE_KEY = 'gsx8s_tracker_data_v1';

// État par défaut
let appData = {
  odometer: 0,
  lastChainOdo: 0,
  lastTireDate: new Date().toISOString(),
  logs: [] // { id, type: 'odo'|'fuel'|'maint', date, odo, liters, price, isFull }
};

// Initialisation
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  renderAll();
  registerSW();
});

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      appData = JSON.parse(saved);
    } catch (e) {
      console.error('Erreur lecture sauvegarde:', e);
    }
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  renderAll();
}

// Gestion des onglets
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  if (tab === 'odo') {
    document.querySelectorAll('.tab-btn')[0].classList.add('active');
    document.getElementById('form-odo').classList.remove('hidden');
    document.getElementById('form-fuel').classList.add('hidden');
  } else {
    document.querySelectorAll('.tab-btn')[1].classList.add('active');
    document.getElementById('form-fuel').classList.remove('hidden');
    document.getElementById('form-odo').classList.add('hidden');
  }
}

// Ajout Kilométrage seul
function handleOdoSubmit(e) {
  e.preventDefault();
  const newOdo = parseInt(document.getElementById('input-odo').value, 10);

  if (newOdo < appData.odometer) {
    alert(`Le kilométrage saisi (${newOdo} km) est inférieur au compteur actuel (${appData.odometer} km).`);
    return;
  }

  appData.odometer = newOdo;
  appData.logs.unshift({
    id: Date.now(),
    type: 'odo',
    date: new Date().toISOString(),
    odo: newOdo
  });

  document.getElementById('input-odo').value = '';
  saveData();
}

// Ajout Plein d'essence
function handleFuelSubmit(e) {
  e.preventDefault();
  const odo = parseInt(document.getElementById('fuel-odo').value, 10);
  const liters = parseFloat(document.getElementById('fuel-liters').value);
  const price = parseFloat(document.getElementById('fuel-price').value);
  const isFull = document.getElementById('fuel-full').checked;

  if (odo < appData.odometer) {
    alert(`Le kilométrage du plein (${odo} km) est inférieur au compteur actuel (${appData.odometer} km).`);
    return;
  }

  appData.odometer = odo;
  appData.logs.unshift({
    id: Date.now(),
    type: 'fuel',
    date: new Date().toISOString(),
    odo,
    liters,
    price,
    isFull
  });

  document.getElementById('form-fuel').reset();
  document.getElementById('fuel-full').checked = true;
  saveData();
}

// Validation entretien (Chaîne ou Pneus)
function resetMaintenance(type) {
  if (type === 'chain') {
    appData.lastChainOdo = appData.odometer;
    appData.logs.unshift({
      id: Date.now(),
      type: 'maint',
      label: 'Entretien chaîne',
      date: new Date().toISOString(),
      odo: appData.odometer
    });
  } else if (type === 'tire') {
    appData.lastTireDate = new Date().toISOString();
    appData.logs.unshift({
      id: Date.now(),
      type: 'maint',
      label: 'Pression pneus',
      date: new Date().toISOString(),
      odo: appData.odometer
    });
  }
  saveData();
}

// Calculs Consommation et Coût/km
function calculateStats() {
  const fuelLogs = appData.logs
    .filter(l => l.type === 'fuel')
    .sort((a, b) => a.odo - b.odo);

  let avgConso = null;
  let lastConso = null;
  let costPerKm = null;
  let totalCost = fuelLogs.reduce((sum, l) => sum + l.price, 0);

  if (fuelLogs.length >= 2) {
    const firstOdo = fuelLogs[0].odo;
    const lastOdo = fuelLogs[fuelLogs.length - 1].odo;
    const totalDist = lastOdo - firstOdo;

    // On exclut le 1er plein de référence pour la conso & le coût sur la distance parcourue entre les pleins
    const litersConsumed = fuelLogs.slice(1).reduce((sum, l) => sum + l.liters, 0);
    const costConsumed = fuelLogs.slice(1).reduce((sum, l) => sum + l.price, 0);

    if (totalDist > 0) {
      avgConso = (litersConsumed / totalDist) * 100;
      costPerKm = costConsumed / totalDist;
    }

    // Calcul sur le dernier plein complet uniquement
    const lastEntry = fuelLogs[fuelLogs.length - 1];
    if (lastEntry.isFull) {
      // Chercher le plein complet précédent
      let prevFullIndex = -1;
      for (let i = fuelLogs.length - 2; i >= 0; i--) {
        if (fuelLogs[i].isFull) {
          prevFullIndex = i;
          break;
        }
      }
      if (prevFullIndex !== -1) {
        const distSegment = lastEntry.odo - fuelLogs[prevFullIndex].odo;
        const litersSegment = fuelLogs
          .slice(prevFullIndex + 1)
          .reduce((sum, l) => sum + l.liters, 0);
        if (distSegment > 0) {
          lastConso = (litersSegment / distSegment) * 100;
        }
      }
    }
  }

  return { avgConso, lastConso, costPerKm, totalCost };
}

// Mise à jour de l'interface
function renderAll() {
  // 1. Compteur global
  document.getElementById('current-odo').textContent = appData.odometer.toLocaleString('fr-FR');
  document.getElementById('input-odo').placeholder = `> ${appData.odometer}`;
  document.getElementById('fuel-odo').placeholder = `> ${appData.odometer}`;

  // 2. Chaîne (500 km)
  const kmSinceChain = Math.max(0, appData.odometer - appData.lastChainOdo);
  const chainPct = Math.min(100, (kmSinceChain / 500) * 100);
  const chainBox = document.getElementById('chain-box');
  const chainFill = document.getElementById('chain-progress');
  const chainBadge = document.getElementById('chain-badge');

  document.getElementById('chain-status').textContent = `${kmSinceChain} / 500 km`;
  chainFill.style.width = `${chainPct}%`;

  chainBox.classList.remove('due', 'soon');
  chainBadge.classList.remove('ok', 'soon', 'due');

  if (kmSinceChain >= 500) {
    chainBox.classList.add('due');
    chainFill.style.backgroundColor = 'var(--danger)';
    chainBadge.classList.add('due');
    chainBadge.textContent = 'À FAIRE';
  } else if (kmSinceChain >= 400) {
    chainBox.classList.add('soon');
    chainFill.style.backgroundColor = 'var(--warning)';
    chainBadge.classList.add('soon');
    chainBadge.textContent = 'BIENTÔT';
  } else {
    chainFill.style.backgroundColor = 'var(--suzuki-blue-bright)';
    chainBadge.classList.add('ok');
    chainBadge.textContent = 'OK';
  }

  // 3. Pneus (14 jours)
  const now = new Date();
  const lastTire = new Date(appData.lastTireDate);
  const daysSinceTire = Math.floor((now - lastTire) / (1000 * 60 * 60 * 24));
  const tirePct = Math.min(100, (daysSinceTire / 14) * 100);
  const tireBox = document.getElementById('tire-box');
  const tireFill = document.getElementById('tire-progress');
  const tireBadge = document.getElementById('tire-badge');

  document.getElementById('tire-status').textContent = `${daysSinceTire} / 14 jours`;
  tireFill.style.width = `${tirePct}%`;

  tireBox.classList.remove('due', 'soon');
  tireBadge.classList.remove('ok', 'soon', 'due');

  if (daysSinceTire >= 14) {
    tireBox.classList.add('due');
    tireFill.style.backgroundColor = 'var(--danger)';
    tireBadge.classList.add('due');
    tireBadge.textContent = 'À VÉRIFIER';
  } else if (daysSinceTire >= 11) {
    tireBox.classList.add('soon');
    tireFill.style.backgroundColor = 'var(--warning)';
    tireBadge.classList.add('soon');
    tireBadge.textContent = 'BIENTÔT';
  } else {
    tireFill.style.backgroundColor = 'var(--suzuki-blue-bright)';
    tireBadge.classList.add('ok');
    tireBadge.textContent = 'OK';
  }

  // 4. KPIs Carburant
  const stats = calculateStats();
  document.getElementById('avg-conso').innerHTML = stats.avgConso
    ? `${stats.avgConso.toFixed(2)} <small>L/100</small>`
    : `-- <small>L/100</small>`;

  document.getElementById('last-conso').textContent = stats.lastConso
    ? `Dernier plein : ${stats.lastConso.toFixed(2)} L/100`
    : `Dernier plein : --`;

  document.getElementById('cost-per-km').innerHTML = stats.costPerKm
    ? `${stats.costPerKm.toFixed(3)} <small>€/km</small>`
    : `-- <small>€/km</small>`;

  document.getElementById('total-fuel-cost').textContent = `Total cumulé : ${stats.totalCost.toFixed(2)} €`;

  // 5. Historique
  const list = document.getElementById('history-list');
  list.innerHTML = '';

  if (appData.logs.length === 0) {
    list.innerHTML = '<li class="history-item"><span class="hist-date">Aucune entrée enregistrée.</span></li>';
    return;
  }

  appData.logs.slice(0, 20).forEach(log => {
    const li = document.createElement('li');
    li.className = 'history-item';
    const dateStr = new Date(log.date).toLocaleDateString('fr-FR', {
      day: '2-digit', month: '2-digit', year: '2-digit'
    });

    if (log.type === 'fuel') {
      li.innerHTML = `
        <div>
          <span class="hist-type fuel">⛽ Plein (${log.liters} L — ${log.price.toFixed(2)} €)</span>
          <span class="hist-date">${dateStr}</span>
        </div>
        <strong>${log.odo} km</strong>
      `;
    } else if (log.type === 'maint') {
      li.innerHTML = `
        <div>
          <span class="hist-type">🔧 ${log.label}</span>
          <span class="hist-date">${dateStr}</span>
        </div>
        <strong>${log.odo} km</strong>
      `;
    } else {
      li.innerHTML = `
        <div>
          <span class="hist-type">🏍️ Relevé compteur</span>
          <span class="hist-date">${dateStr}</span>
        </div>
        <strong>${log.odo} km</strong>
      `;
    }
    list.appendChild(li);
  });
}

// Export JSON
function exportJSON() {
  const dataStr = JSON.stringify(appData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `gsx8s-backup-${date}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Import JSON
function importJSON(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if (typeof imported.odometer === 'number' && Array.isArray(imported.logs)) {
        appData = imported;
        saveData();
        alert('Sauvegarde importée avec succès.');
      } else {
        alert('Format de fichier JSON invalide.');
      }
    } catch (err) {
      alert('Erreur lors de la lecture du fichier.');
    }
  };
  reader.readAsText(file);
}

function clearHistory() {
  if (confirm('Effacer toutes les données enregistrées sur cet appareil ?')) {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  }
}

// Enregistrement Service Worker
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(err => console.log('SW non enregistré:', err));
  }
}
