// StageMatch demo interactions. Everything runs locally in the browser.
const toast = document.querySelector('.toast');
let toastTimer;
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function readApplications() {
  try {
    const stored = JSON.parse(localStorage.getItem('stagematch-applications') || '[]');
    return Array.isArray(stored) ? stored.map(item => typeof item === 'string' ? { id: item, date: 'Aujourd’hui' } : item) : [];
  } catch { return []; }
}

function refreshApplicationCount() {
  const count = readApplications().length;
  document.querySelectorAll('#application-count, #application-nav-count').forEach(node => { node.textContent = count; });
  document.querySelectorAll('#offer-grid .offer-card').forEach(card => {
    const button = card.querySelector('.apply-button');
    if (!button) return;
    const id = card.querySelector('.favorite-button')?.dataset.favorite;
    const alreadyApplied = readApplications().some(item => item.id === id);
    button.textContent = alreadyApplied ? 'Candidature envoyée ✓' : 'Postuler ↗';
    button.disabled = alreadyApplied;
  });
}

// Local application dialog: a selected CV is not uploaded in this static demo.
let pendingOfferId = null;
const applicationDialog = document.querySelector('#apply-dialog');
const applyForm = document.querySelector('#apply-form');
if (applicationDialog && applyForm && !window.StageMatch?.ready) {
  document.querySelector('#close-apply-dialog')?.addEventListener('click', () => applicationDialog.close());
  applyForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!applyForm.reportValidity() || !pendingOfferId) return;
    const applications = readApplications();
    if (!applications.some(item => item.id === pendingOfferId)) {
      applications.push({ id: pendingOfferId, date: new Date().toLocaleDateString('fr-FR') });
      localStorage.setItem('stagematch-applications', JSON.stringify(applications));
    }
    applicationDialog.close();
    applyForm.reset();
    pendingOfferId = null;
    refreshApplicationCount();
    showToast('Candidature ajoutée au suivi (démo locale). Le CV n’a pas été envoyé.');
  });
}

// Build the correct registration form for the selected customer segment.
const signupForm = document.querySelector('#signup-form');
if (signupForm) {
  const profiles = {
    etudiant: { title: 'Créer mon compte étudiant', subtitle: 'Trouvez les stages qui correspondent à votre parcours.', dashboard: 'etudiant.html', field: 'Filière / spécialité', placeholder: 'Ex. Informatique', org: false, organizationLabel: 'Nom de l’établissement', organizationPlaceholder: 'Ex. Université de Tunis' },
    entreprise: { title: 'Créer un compte entreprise', subtitle: 'Présentez votre entreprise et rencontrez de nouveaux talents.', dashboard: 'entreprise.html', field: 'Secteur d’activité', placeholder: 'Ex. Technologie', org: true, organizationLabel: "Nom de l'entreprise", organizationPlaceholder: 'Ex. Novalab' },
    universite: { title: 'Créer un compte université', subtitle: 'Accompagnez vos étudiants vers le monde professionnel.', dashboard: 'universite.html', field: 'Service / département', placeholder: 'Ex. Bureau des stages', org: true, organizationLabel: 'Nom de l’établissement', organizationPlaceholder: 'Ex. Université de Tunis' }
  };
  const params = new URLSearchParams(window.location.search);
  const key = params.get('profil');
  const profile = profiles[key];
  if (!profile) {
    window.location.replace('index.html');
  } else {
    document.querySelector('#signup-profile').value = key;
    document.querySelector('#signup-title').textContent = profile.title;
    document.querySelector('#signup-subtitle').textContent = profile.subtitle;F
    const extraLabel = document.querySelector('#field-extra-label');
    extraLabel.firstChild.textContent = profile.field;
    extraLabel.querySelector('input').placeholder = profile.placeholder;
    const organizationLabel = document.querySelector('#organization-label');
    const organizationInput = organizationLabel.querySelector('input');
    organizationLabel.hidden = !profile.org;
    organizationLabel.firstChild.textContent = profile.organizationLabel;
    organizationInput.required = profile.org;
    organizationInput.placeholder = profile.organizationPlaceholder;
    if (!window.StageMatch?.ready) signupForm.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(signupForm);
      const error = document.querySelector('#signup-error');
      if (data.get('password') !== data.get('confirm')) {
        error.textContent = 'Les deux mots de passe ne correspondent pas.';
        error.hidden = false;
        return;
      }
      if (!signupForm.reportValidity()) return;
      error.textContent = 'Aucun compte ne sera créé ici : configurez Supabase dans js/supabase-config.js pour activer l’inscription réelle.';
      error.hidden = false;
    });
  }
}

// Keep the login route honest while this static prototype has no authentication server.
const loginForm = document.querySelector('#login-form');
if (loginForm && !window.StageMatch?.ready) {
  loginForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!loginForm.reportValidity()) return;
    const info = document.querySelector('#login-info');
    info.textContent = 'La connexion réelle n’est pas configurée. Ajoutez les valeurs publiques du projet Supabase dans js/supabase-config.js.';
    info.hidden = false;
  });
}

// Student offer filters and saved favorites.
const offerGrid = document.querySelector('#offer-grid');
if (offerGrid && !window.StageMatch?.ready) {
  const cards = [...offerGrid.querySelectorAll('.offer-card')];
  const search = document.querySelector('#offer-search');
  const sector = document.querySelector('#sector-filter');
  const location = document.querySelector('#location-filter');
  const favorites = new Set(JSON.parse(localStorage.getItem('stagematch-favorites') || '[]'));
  const refreshFavorites = () => {
    document.querySelector('#favorite-count').textContent = favorites.size;
    cards.forEach(card => {
      const button = card.querySelector('.favorite-button');
      const active = favorites.has(button.dataset.favorite);
      button.classList.toggle('is-favorite', active);
      button.textContent = active ? '♥' : '♡';
    });
  };
  const filterOffers = () => {
    const query = search.value.trim().toLocaleLowerCase('fr');
    let count = 0;
    cards.forEach(card => {
      const matches = card.dataset.search.includes(query)
        && (sector.value === 'all' || card.dataset.sector === sector.value)
        && (location.value === 'all' || card.dataset.location === location.value);
      card.hidden = !matches;
      if (matches) count += 1;
    });
    document.querySelector('#result-count').textContent = `${count} opportunité${count > 1 ? 's' : ''}`;
    document.querySelector('#empty-state').hidden = count !== 0;
  };
  [search, sector, location].forEach(control => control.addEventListener('input', filterOffers));
  offerGrid.addEventListener('click', event => {
    const favoriteButton = event.target.closest('.favorite-button');
    if (favoriteButton) {
      const id = favoriteButton.dataset.favorite;
      if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
      localStorage.setItem('stagematch-favorites', JSON.stringify([...favorites]));
      refreshFavorites();
      showToast(favorites.has(id) ? 'Offre ajoutée à vos favoris.' : 'Offre retirée de vos favoris.');
    }
    if (event.target.closest('.apply-button')) {
      const card = event.target.closest('.offer-card');
      const id = card.querySelector('.favorite-button')?.dataset.favorite;
      const applications = readApplications();
      if (applications.some(item => item.id === id)) {
        showToast('Vous avez déjà postulé à cette offre.');
      } else if (applicationDialog) {
        pendingOfferId = id;
        document.querySelector('#apply-offer-title').textContent = card.querySelector('h3').textContent;
        applicationDialog.showModal();
      }
    }
  });
  refreshFavorites();
  refreshApplicationCount();
}

// Show sent applications on their own page.
const applicationsList = document.querySelector('#applications-list');
if (applicationsList && !window.StageMatch?.ready) {
  const offers = {
    dev: { company: 'NOVALAB', sector: 'Technologie', title: 'Développeur·se web', place: 'Tunis', duration: '3–6 mois', mark: 'N', color: 'mark-blue' },
    ux: { company: 'PIXELWAVE', sector: 'Design', title: 'Designer UX/UI', place: 'À distance', duration: '4–6 mois', mark: 'P', color: 'mark-purple' },
    marketing: { company: 'MEDINA STUDIO', sector: 'Marketing', title: 'Marketing digital', place: 'Sousse', duration: '3–6 mois', mark: 'M', color: 'mark-pink' },
    finance: { company: 'NEXORA', sector: 'Finance', title: 'Analyste financier·ère', place: 'Tunis', duration: '4–6 mois', mark: 'N', color: 'mark-green' },
    data: { company: 'OPEN MINDS', sector: 'Technologie', title: 'Data analyst', place: 'À distance', duration: '3–6 mois', mark: 'O', color: 'mark-cyan' },
    graphiste: { company: 'STUDIO NORD', sector: 'Design', title: 'Graphiste', place: 'Tunis', duration: '3 mois', mark: 'S', color: 'mark-orange' }
  };
  const drawApplications = () => {
    const applications = readApplications().filter(item => offers[item.id]);
    applicationsList.innerHTML = applications.map(item => {
      const offer = offers[item.id];
      return `<article class="application-row"><span class="company-mark application-company-mark ${offer.color}">${offer.mark}</span><div class="application-info"><div class="application-company">${offer.company} · ${offer.sector}</div><h3>${offer.title}</h3><div class="application-meta">📍 ${offer.place} · ${offer.duration} · Envoyée le ${item.date}</div></div><div class="application-actions"><span class="status-sent">● Envoyée</span><a class="text-link" href="offres.html">Voir les offres ↗</a></div></article>`;
    }).join('');
    document.querySelector('#applications-result-count').textContent = `${applications.length} candidature${applications.length > 1 ? 's' : ''}`;
    document.querySelector('#applications-empty').hidden = applications.length !== 0;
    refreshApplicationCount();
  };
  drawApplications();
}

// Render saved student offers on their own page and let the student remove them.
const favoritesGrid = document.querySelector('#favorites-grid');
if (favoritesGrid && !window.StageMatch?.ready) {
  const offers = [
    { id: 'dev', company: 'NOVALAB', sector: 'Technologie', title: 'Développeur·se web', description: 'Créez des expériences web utiles aux côtés d’une équipe passionnée.', tags: ['React', 'JavaScript', 'Hybride'], place: 'Tunis', duration: '3–6 mois', mark: 'N', color: 'mark-blue' },
    { id: 'ux', company: 'PIXELWAVE', sector: 'Design', title: 'Designer UX/UI', description: 'Participez à la conception de produits numériques qui font la différence.', tags: ['Figma', 'UX research', 'Remote'], place: 'À distance', duration: '4–6 mois', mark: 'P', color: 'mark-purple' },
    { id: 'marketing', company: 'MEDINA STUDIO', sector: 'Marketing', title: 'Marketing digital', description: 'Donnez vie à des campagnes créatives et mesurez leur impact.', tags: ['Social media', 'Contenu', 'Présentiel'], place: 'Sousse', duration: '3–6 mois', mark: 'M', color: 'mark-pink' },
    { id: 'finance', company: 'NEXORA', sector: 'Finance', title: 'Analyste financier·ère', description: 'Transformez les chiffres en idées et accompagnez des décisions concrètes.', tags: ['Excel', 'Analyse', 'Hybride'], place: 'Tunis', duration: '4–6 mois', mark: 'N', color: 'mark-green' },
    { id: 'data', company: 'OPEN MINDS', sector: 'Technologie', title: 'Data analyst', description: 'Aidez nos équipes à découvrir les histoires cachées dans les données.', tags: ['Python', 'SQL', 'Remote'], place: 'À distance', duration: '3–6 mois', mark: 'O', color: 'mark-cyan' },
    { id: 'graphiste', company: 'STUDIO NORD', sector: 'Design', title: 'Graphiste', description: 'Faites grandir l’identité visuelle de marques en pleine évolution.', tags: ['Illustrator', 'Branding', 'Présentiel'], place: 'Tunis', duration: '3 mois', mark: 'S', color: 'mark-orange' }
  ];
  const readFavorites = () => {
    try { return new Set(JSON.parse(localStorage.getItem('stagematch-favorites') || '[]')); }
    catch { return new Set(); }
  };
  const drawFavorites = () => {
    const selected = readFavorites();
    const savedOffers = offers.filter(offer => selected.has(offer.id));
    favoritesGrid.innerHTML = savedOffers.map(offer => `<article class="offer-card"><div class="offer-top"><span class="company-mark ${offer.color}">${offer.mark}</span><button class="favorite-button is-favorite" aria-label="Retirer ${offer.title} des favoris" data-favorite="${offer.id}">♥</button></div><div class="offer-company">${offer.company} <span>·</span> ${offer.sector}</div><h3>${offer.title}</h3><p class="offer-desc">${offer.description}</p><div class="tag-row">${offer.tags.map(tag => `<span>${tag}</span>`).join('')}</div><div class="offer-bottom"><span>📍 ${offer.place}</span><span>${offer.duration}</span></div><a class="text-link" href="offres.html">Retour aux offres <span>↗</span></a></article>`).join('');
    document.querySelector('#favorites-result-count').textContent = `${savedOffers.length} offre${savedOffers.length > 1 ? 's' : ''}`;
    document.querySelector('#favorites-empty').hidden = savedOffers.length !== 0;
  };
  favoritesGrid.addEventListener('click', event => {
    const button = event.target.closest('.favorite-button');
    if (!button) return;
    const selected = readFavorites();
    selected.delete(button.dataset.favorite);
    localStorage.setItem('stagematch-favorites', JSON.stringify([...selected]));
    drawFavorites();
    showToast('Offre retirée de vos favoris.');
  });
  drawFavorites();
}

// Company offer form: demonstrate publishing without a server.
const offerDialog = document.querySelector('#offer-dialog');
if (offerDialog && !window.StageMatch?.ready) {
  document.querySelectorAll('#new-offer, #new-offer-secondary').forEach(button => button.addEventListener('click', () => offerDialog.showModal()));
  offerDialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    offerDialog.close();
    event.target.reset();
    showToast('Votre offre est prête à être publiée. (Démo locale)');
  });
}

// University student search.
const studentSearch = document.querySelector('#student-search');
if (studentSearch) studentSearch.addEventListener('input', () => {
  const query = studentSearch.value.trim().toLocaleLowerCase('fr');
  document.querySelectorAll('#student-table tbody tr').forEach(row => { row.hidden = !row.dataset.student.includes(query); });
});

// Navigation and sample actions.
const menuToggle = document.querySelector('.menu-toggle');
if (menuToggle) menuToggle.addEventListener('click', () => document.querySelector('.main-nav').classList.toggle('open'));
const inviteButton = document.querySelector('#invite-student');
if (inviteButton) inviteButton.addEventListener('click', () => showToast('Lien d’invitation prêt à être envoyé. (Démo locale)'));

// Learning page: combine the selected skill area with the free/paid filter.
const courseGrid = document.querySelector('#course-grid');
if (courseGrid) {
  const courseCards = [...courseGrid.querySelectorAll('.course-card')];
  const courseSkill = document.querySelector('#course-skill');
  const courseFilters = [...document.querySelectorAll('[data-cost-filter]')];
  let selectedCost = 'all';
  const refreshCourses = () => {
    let visible = 0;
    courseCards.forEach(card => {
      const matchesCost = selectedCost === 'all' || card.dataset.cost === selectedCost;
      const matchesSkill = courseSkill.value === 'all' || card.dataset.skill === courseSkill.value;
      card.hidden = !(matchesCost && matchesSkill);
      if (!card.hidden) visible += 1;
    });
    document.querySelector('#course-empty').hidden = visible > 0;
  };
  courseSkill.addEventListener('change', refreshCourses);
  courseFilters.forEach(button => button.addEventListener('click', () => {
    selectedCost = button.dataset.costFilter;
    courseFilters.forEach(filter => {
      const active = filter === button;
      filter.classList.toggle('is-active', active);
      filter.setAttribute('aria-pressed', String(active));
    });
    refreshCourses();
  }));
  refreshCourses();
}

// Chat page: prepared example replies make the prototype interactive without pretending
// that a real AI service is connected.
const assistantForm = document.querySelector('#assistant-form');
if (assistantForm) {
  const assistantInput = document.querySelector('#assistant-message');
  const chatMessages = document.querySelector('#chat-messages');
  const addChatMessage = (text, sender) => {
    const message = document.createElement('div');
    message.className = 'chat-message ' + (sender === 'user' ? 'user-message' : 'assistant-message');
    if (sender !== 'user') {
      const avatar = document.createElement('span');
      avatar.className = 'message-avatar';
      avatar.textContent = 'SM';
      message.append(avatar);
    }
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    message.append(paragraph);
    chatMessages.append(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  };
  const getDemoReply = question => {
    const normalized = question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');
    if (/cv|curriculum|resume|profil/.test(normalized)) {
      return 'Pour renforcer votre CV :\n• Adaptez le titre au stage visé.\n• Placez vos compétences utiles près du début.\n• Décrivez vos projets avec votre rôle et les outils utilisés.\n• Relisez les dates et l’orthographe.\nCette réponse est un conseil général : la démo ne lit pas les fichiers CV.';
    }
    if (/lettre|motivation/.test(normalized)) {
      return 'Pour votre message de motivation, expliquez en quelques phrases :\n• pourquoi cette offre vous intéresse ;\n• une compétence ou un projet en lien avec l’offre ;\n• ce que vous aimeriez apprendre pendant le stage.\nPersonnalisez le texte pour chaque entreprise.';
    }
    if (/entretien|interview/.test(normalized)) {
      return 'Pour préparer un entretien :\n• relisez les missions et les compétences demandées ;\n• préparez un exemple de projet que vous avez réalisé ;\n• entraînez-vous à expliquer ce que vous avez appris ;\n• préparez une question à poser à l’équipe.';
    }
    if (/formation|cours|apprendre|gratuit|payant/.test(normalized)) {
      return 'Pour choisir une formation, partez d’une compétence demandée dans l’offre qui vous intéresse. StageMatch propose des exemples gratuits et certifiants dans la page Conseils & formations. Vérifiez toujours le tarif, le certificat et les dates sur la plateforme.';
    }
    if (/stage|offre|postul|candidature/.test(normalized)) {
      return 'Commencez par préciser le domaine, la durée et la région qui vous intéressent. Consultez les offres StageMatch, repérez les compétences demandées et adaptez votre CV avant de postuler.';
    }
    return 'Je peux vous aider avec des conseils généraux sur le CV, la lettre de motivation, l’entretien ou les formations. Essayez une de ces questions depuis le panneau à gauche.';
  };
  assistantForm.addEventListener('submit', event => {
    event.preventDefault();
    const question = assistantInput.value.trim();
    if (!question) return;
    addChatMessage(question, 'user');
    assistantInput.value = '';
    addChatMessage(getDemoReply(question), 'assistant');
  });
  document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => {
    assistantInput.value = button.dataset.prompt;
    assistantForm.requestSubmit();
    assistantInput.focus();
  }));
}
const partnerButton = document.querySelector('#partner-info');
if (partnerButton) partnerButton.addEventListener('click', () => showToast('Le réseau StageMatch rassemble 37 entreprises partenaires.'));
