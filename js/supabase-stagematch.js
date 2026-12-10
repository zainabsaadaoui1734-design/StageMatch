/* Couche d'accès StageMatch. Le SDK v2 est chargé par les pages HTML. */
(function () {
  const config = window.STAGEMATCH_SUPABASE_CONFIG || {};
  const ready = Boolean(config.url && config.publishableKey && window.supabase?.createClient);
  const client = ready ? window.supabase.createClient(config.url, config.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  }) : null;

  async function profile() {
    if (!client) return null;
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError) throw userError;
    if (!user) return null;
    const { data, error } = await client.from('profiles').select('id, role, display_name').eq('id', user.id).single();
    if (error) throw error;
    return { ...data, email: user.email };
  }

  async function isAdmin() {
    if (!client) return false;
    const { data, error } = await client.rpc('is_stagematch_admin');
    return !error && Boolean(data);
  }

  function safeReturnPath() {
    const requested = new URLSearchParams(location.search).get('next') || '';
    const allowed = /^(index|offres|etudiant|candidatures|favoris|entreprise|universite)\.html(?:#[\w-]+|\?apply=[0-9a-f-]{36})?$/i;
    return allowed.test(requested) ? requested : '';
  }

  async function requireRole(roles) {
    if (!ready) return null; // La maquette reste visible tant que la connexion n'est pas configurée.
    const current = await profile();
    if (!current) {
      const target = `${location.pathname.split('/').pop()}${location.hash}`;
      location.replace(`connexion.html?next=${encodeURIComponent(target)}`);
      return null;
    }
    if (!roles.includes(current.role)) {
      location.replace(current.role === 'etudiant' ? 'etudiant.html' : current.role === 'entreprise' ? 'entreprise.html' : 'universite.html');
      return null;
    }
    return current;
  }

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const durationLabel = months => months ? `${months} mois` : 'Durée à préciser';

  async function loadOffers() {
    const grid = document.querySelector('#offer-grid');
    if (!grid) return;
    const counter = document.querySelector('#result-count');
    const empty = document.querySelector('#empty-state');
    grid.setAttribute('aria-busy', 'true');
    const { data, error } = await window.StageMatch.listOffers();
    grid.removeAttribute('aria-busy');
    if (error) {
      grid.innerHTML = `<p class="data-message" role="status">Impossible de charger les offres depuis Supabase. Vérifiez la configuration et les règles RLS.</p>`;
      if (counter) counter.textContent = 'Erreur de chargement';
      return;
    }
    const studentView = document.body.dataset.space === 'student';
    const addFilterOptions = (selector, values, label) => {
      const select = document.querySelector(selector);
      if (!select) return;
      const previous = select.value;
      select.replaceChildren(new Option(label, 'all'));
      [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')).forEach(value => select.add(new Option(value, value)));
      if ([...select.options].some(option => option.value === previous)) select.value = previous;
    };
    addFilterOptions('#sector-filter', data.map(offer => offer.domain), 'Tous les domaines');
    addFilterOptions('#location-filter', data.map(offer => offer.location), 'Tous les lieux');
    if (!data.length) {
  if (counter) counter.textContent = `${grid.querySelectorAll('.offer-card').length} offres`;
  if (empty) empty.hidden = true;
}
    if (data.length) grid.innerHTML = data.map(offer => {
      const organizationName = offer.organization_name;
      const search = [offer.title, offer.description, offer.domain, offer.location, organizationName, ...(offer.skills || [])].filter(Boolean).join(' ').toLocaleLowerCase('fr');
      const tags = (offer.skills || []).map(skill => `<span>${escapeHtml(skill)}</span>`).join('');
      const action = studentView
        ? '<button type="button" class="text-link apply-button">Postuler ↗</button>'
        : `<a class="text-link" data-apply-offer="${escapeHtml(offer.id)}" href="connexion.html?next=${encodeURIComponent(`etudiant.html?apply=${offer.id}`)}">Se connecter pour postuler ↗</a>`;
      return `<article class="offer-card" data-offer-id="${escapeHtml(offer.id)}" data-sector="${escapeHtml(offer.domain || '')}" data-location="${escapeHtml(offer.location || '')}" data-search="${escapeHtml(search)}"><div class="offer-top"><span class="company-mark mark-orange">${escapeHtml((organizationName || 'S').slice(0, 1).toUpperCase())}</span><button type="button" class="favorite-button" aria-label="Ajouter ${escapeHtml(offer.title)} aux favoris" data-favorite="${escapeHtml(offer.id)}">♡</button></div><div class="offer-company">${escapeHtml(organizationName || 'Organisation')} · ${escapeHtml(offer.organization_sector || offer.domain || '')}</div><h3>${escapeHtml(offer.title)}</h3><p class="offer-desc">${escapeHtml(offer.description)}</p><div class="tag-row">${tags}</div><div class="offer-bottom"><span>📍 ${escapeHtml(offer.location || 'Lieu à préciser')}</span><span>${escapeHtml(durationLabel(offer.duration_months))}</span></div>${action}</article>`;
    }).join('');
    if (counter && data.length) counter.textContent = `${data.length} offre${data.length > 1 ? 's' : ''}`;
if (empty) empty.hidden = grid.querySelectorAll('.offer-card').length !== 0;
    const filter = () => {
      const query = (document.querySelector('#offer-search')?.value || '').trim().toLocaleLowerCase('fr');
      const sector = document.querySelector('#sector-filter')?.value || 'all';
      const locationValue = document.querySelector('#location-filter')?.value || 'all';
      let visible = 0;
      grid.querySelectorAll('.offer-card').forEach(card => {
        const matches = card.dataset.search.includes(query) && (sector === 'all' || card.dataset.sector === sector) && (locationValue === 'all' || card.dataset.location === locationValue);
        card.hidden = !matches;
        if (matches) visible++;
      });
      if (counter) counter.textContent = `${visible} offre${visible > 1 ? 's' : ''}`;
      if (empty) empty.hidden = visible !== 0;
    };
    ['#offer-search', '#sector-filter', '#location-filter'].forEach(selector => document.querySelector(selector)?.addEventListener('input', filter));
    grid.addEventListener('click', async event => {
      const applyLink = event.target.closest('[data-apply-offer]');
      if (applyLink) {
        event.preventDefault();
        const current = await window.StageMatch.profile();
        const offerId = applyLink.dataset.applyOffer;
        if (!current) location.assign(`connexion.html?next=${encodeURIComponent(`etudiant.html?apply=${offerId}`)}`);
        else if (current.role === 'etudiant') location.assign(`etudiant.html?apply=${encodeURIComponent(offerId)}`);
        else alert('Seuls les comptes étudiants peuvent postuler.');
        return;
      }
      const favorite = event.target.closest('.favorite-button');
      if (favorite) {
        const result = favorite.classList.contains('is-favorite') ? await window.StageMatch.removeFavorite(favorite.dataset.favorite) : await window.StageMatch.saveFavorite(favorite.dataset.favorite);
        if (result.error) { alert('Connectez-vous avec un compte étudiant pour gérer vos favoris.'); return; }
        favorite.classList.toggle('is-favorite'); favorite.textContent = favorite.classList.contains('is-favorite') ? '♥' : '♡';
      }
      if (event.target.closest('.apply-button')) {
        const current = await window.StageMatch.profile();
        if (!current) { location.assign(`connexion.html?next=${encodeURIComponent('etudiant.html')}`); return; }
        window.pendingSupabaseOfferId = event.target.closest('.offer-card').dataset.offerId;
        document.querySelector('#apply-offer-title').textContent = event.target.closest('.offer-card').querySelector('h3').textContent;
        document.querySelector('#apply-dialog')?.showModal();
      }
    });
  }

  async function loadPrivateLists() {
    const appList = document.querySelector('#applications-list');
    if (appList) {
      const { data, error } = await window.StageMatch.listMyApplications();
      if (error) { appList.textContent = 'Impossible de charger vos candidatures.'; return; }
      appList.replaceChildren();
      for (const item of data) {
        const row = document.createElement('article'); row.className = 'application-row';
        const title = document.createElement('h3'); title.textContent = item.offers?.title || 'Offre';
        const company = document.createElement('p'); company.textContent = item.offers?.organizations?.name || '';
        const status = document.createElement('span'); status.className = 'status-sent'; status.textContent = item.status;
        row.append(title, company, status); appList.append(row);
      }
      const empty = document.querySelector('#applications-empty'); if (empty) empty.hidden = data.length > 0;
      const count = document.querySelector('#applications-result-count'); if (count) count.textContent = `${data.length} candidature${data.length > 1 ? 's' : ''}`;
    }
    const favoritesGrid = document.querySelector('#favorites-grid');
    if (favoritesGrid) {
      const { data, error } = await window.StageMatch.listFavorites();
      if (error) { favoritesGrid.textContent = 'Impossible de charger vos favoris.'; return; }
      favoritesGrid.replaceChildren();
      for (const favorite of data) {
        const card = document.createElement('article'); card.className = 'offer-card';
        const title = document.createElement('h3'); title.textContent = favorite.offers?.title || 'Offre fermée';
        const button = document.createElement('button'); button.type = 'button'; button.className = 'text-link'; button.textContent = 'Retirer des favoris';
        button.addEventListener('click', async () => { const result = await window.StageMatch.removeFavorite(favorite.offer_id); if (!result.error) card.remove(); });
        card.append(title, button); favoritesGrid.append(card);
      }
      const empty = document.querySelector('#favorites-empty'); if (empty) empty.hidden = data.length > 0;
      const count = document.querySelector('#favorites-result-count'); if (count) count.textContent = `${data.length} offre${data.length > 1 ? 's' : ''}`;
    }
  }
  
  

async function loadCompanyOffers() {
  const tbody = document.querySelector('#offres tbody');
  if (!tbody) return { data: [], error: null };

  const result = await window.StageMatch.listMyOffers();

  if (result.error || !result.data?.length) return result;

  tbody.replaceChildren();

  result.data.forEach(offer => {
    const row = document.createElement('tr');

    const offerCell = document.createElement('td');
    const title = document.createElement('span');
    title.className = 'table-title';
    title.textContent = offer.title;

    const subtitle = document.createElement('span');
    subtitle.className = 'table-sub';
    subtitle.textContent = offer.domain || 'Stage';
    offerCell.append(title, subtitle);

    const applicationsCell = document.createElement('td');
    applicationsCell.textContent =
      `${(offer.applications || []).length} candidature(s)`;

    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    status.className = offer.status === 'published'
      ? 'status-pill status-live'
      : 'status-pill status-review';

    status.textContent = offer.status === 'published'
      ? '● Active'
      : offer.status === 'draft'
        ? 'Brouillon'
        : 'Fermée';

    statusCell.append(status);

    const dateCell = document.createElement('td');
    dateCell.textContent = offer.created_at
      ? new Date(offer.created_at).toLocaleDateString('fr-FR')
      : '—';

    const actionCell = document.createElement('td');
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'delete-offer-button';
    deleteButton.textContent = 'Supprimer';

    deleteButton.addEventListener('click', async () => {
      if (!confirm(`Voulez-vous vraiment supprimer l’offre "${offer.title}" ?`)) {
        return;
      }

      deleteButton.disabled = true;
      deleteButton.textContent = 'Suppression...';

      const deletion = await window.StageMatch.deleteMyOffer(offer.id);

      if (deletion.error) {
        alert('Erreur : ' + deletion.error.message);
        deleteButton.disabled = false;
        deleteButton.textContent = 'Supprimer';
        return;
      }

      row.remove();
      alert('L’offre a été supprimée.');
    });

    actionCell.append(deleteButton);
    row.append(offerCell, applicationsCell, statusCell, dateCell, actionCell);
    tbody.append(row);
  });

  return result;
}



  window.StageMatch = {
    ready, client, profile, requireRole, safeReturnPath, isAdmin,
    signOut: () => client ? client.auth.signOut() : Promise.resolve({ error: new Error('Supabase n’est pas configuré.') }),
    
    listOffers: async () => {
      if (!client) return { data: [], error: new Error('Supabase n’est pas configuré.') };
      return client.from('published_offers').select('id,title,description,domain,skills,location,work_mode,duration_months,organization_name,organization_sector').order('created_at', { ascending: false });
    },

    listMyOffers: async () => {
      if (!client) return { data: [], error: new Error('Supabase n’est pas configuré.') };

      const { data: { user }, error: userError } = await client.auth.getUser();

      if (userError || !user) {
        return { data: [], error: userError || new Error('Utilisateur non connecté.') };
      }

      const { data: organization, error: orgError } = await client
        .from('organizations')
        .select('id')
        .eq('owner_id', user.id)
        .single();

      if (orgError) return { data: [], error: orgError };

      return client
        .from('offers')
        .select('id,title,domain,location,status,created_at,applications(id,status)')
        .eq('organization_id', organization.id)
        .order('created_at', { ascending: false });
    },

createOffer: async ({ title, domain, location, description }) => {
  if (!client) {
    return { data: null, error: new Error('Supabase n’est pas configuré.') };
  }

  const { data: { user }, error: userError } = await client.auth.getUser();

  if (userError || !user) {
    return { data: null, error: userError || new Error('Connectez-vous avant de publier.') };
  }

  const { data: organization, error: orgError } = await client
    .from('organizations')
    .select('id')
    .eq('owner_id', user.id)
    .eq('organization_type', 'entreprise')
    .single();

  if (orgError) return { data: null, error: orgError };

  return client.from('offers').insert({
    organization_id: organization.id,
    title: title.trim(),
    description: description.trim(),
    domain: domain,
    location: location.trim(),
    status: 'published'
  }).select().single();
},

deleteMyOffer: async offerId => {
  if (!client) {
    return { error: new Error('Supabase n’est pas configuré.') };
  }

  const { data: { user }, error: userError } = await client.auth.getUser();

  if (userError || !user) {
    return { error: userError || new Error('Utilisateur non connecté.') };
  }

  return client
    .from('offers')
    .delete()
    .eq('id', offerId)
    .select('id')
    .single();
},

    listTrainings: async () => {
      if (!client) return { data: [], error: new Error('Supabase n’est pas configuré.') };
      return client.from('training_resources').select('id,title,provider,url,language,skills,cost_type,price_amount,currency,last_verified_at').eq('is_published', true).order('title');
    },
    listFavorites: async () => client.from('favorites').select('offer_id,offers(id,title,status)').order('created_at', { ascending: false }),
    saveFavorite: async offerId => client.from('favorites').insert({ offer_id: offerId }),
    removeFavorite: async offerId => client.from('favorites').delete().eq('offer_id', offerId),
    listMyApplications: async () => client.from('applications').select('id,status,created_at,offers(title,organizations(name))').order('created_at', { ascending: false }),
    apply: async ({ offerId, cvPath, message }) => {
      const { data: { user }, error } = await client.auth.getUser();
      if (error || !user) return { data: null, error: error || new Error('Connectez-vous avant de postuler.') };
      return client.from('applications').insert({ offer_id: offerId, student_id: user.id, cv_path: cvPath, message: message || null });
    },
    uploadCv: async file => {
      if (!client) throw new Error('Supabase n’est pas configuré.');
      if (!(file instanceof File) || file.type !== 'application/pdf' || file.size > 5 * 1024 * 1024) throw new Error('Choisissez un PDF de 5 Mo maximum.');
      if (await file.slice(0, 5).text() !== '%PDF-') throw new Error('Le fichier sélectionné ne semble pas être un PDF valide.');
      const { data: { user }, error } = await client.auth.getUser();
      if (error || !user) throw error || new Error('Connectez-vous pour déposer un CV.');
      const path = `${user.id}/${crypto.randomUUID()}.pdf`;
      const upload = await client.storage.from('private-cvs').upload(path, file, { contentType: 'application/pdf', upsert: false });
      if (upload.error) throw upload.error;
      return path;
    },
    signedCvUrl: async path => client.storage.from('private-cvs').createSignedUrl(path, 60)
  };

  window.addEventListener('DOMContentLoaded', async () => {
    const form = document.querySelector('#signup-form');
    if (form) form.addEventListener('submit', async event => {
      if (!ready) {
        event.preventDefault();
        const error = document.querySelector('#signup-error');
        error.textContent = 'Inscription réelle indisponible : renseignez l’URL Supabase et la clé publishable dans js/supabase-config.js.';
        error.hidden = false;
        return;
      }
      event.preventDefault();
      const data = new FormData(form);
      const error = document.querySelector('#signup-error');
      if (!form.reportValidity()) return;
      if (data.get('password') !== data.get('confirm')) {
        error.textContent = 'Les deux mots de passe ne correspondent pas.';
        error.hidden = false;
        return;
      }
      const role = data.get('profile');
      const metadata = { role, display_name: String(data.get('name')).trim(), organization_name: String(data.get('organization') || '').trim(), organization_detail: String(data.get('extra') || '').trim() };
      const { data: result, error: signupError } = await client.auth.signUp({ email: data.get('email'), password: data.get('password'), options: { data: metadata, emailRedirectTo: new URL('connexion.html', location.href).href } });
      if (signupError) { error.textContent = signupError.message; error.hidden = false; return; }
      form.querySelector('button[type="submit"]').disabled = true;
      error.textContent = result.session ? 'Compte créé. Votre espace est prêt.' : 'Compte créé. Vérifiez votre boîte e-mail et confirmez votre adresse avant de vous connecter.';
      error.hidden = false;
      if (result.session) location.assign(role === 'etudiant' ? 'etudiant.html' : role === 'entreprise' ? 'entreprise.html' : 'universite.html');
    });

    const login = document.querySelector('#login-form');
    if (login) login.addEventListener('submit', async event => {
      if (!ready) {
        event.preventDefault();
        const info = document.querySelector('#login-info');
        info.textContent = 'Connexion réelle indisponible : configurez js/supabase-config.js avec les valeurs publiques de votre projet.';
        info.hidden = false;
        return;
      }
      event.preventDefault();
      if (!login.reportValidity()) return;
      const data = new FormData(login);
      const info = document.querySelector('#login-info');
      const { error } = await client.auth.signInWithPassword({ email: data.get('email'), password: data.get('password') });
      if (error) { info.textContent = error.message; info.hidden = false; return; }
      try {
        const current = await profile();
        const next = safeReturnPath();
        location.assign(next || (await isAdmin() ? 'admin.html' : current.role === 'etudiant' ? 'etudiant.html' : current.role === 'entreprise' ? 'entreprise.html' : 'universite.html'));
      } catch (profileError) { info.textContent = `Session ouverte, mais le profil n’est pas disponible : ${profileError.message}`; info.hidden = false; }
    });

    const space = document.body.dataset.space;
    const roleBySpace = { student: 'etudiant', applications: 'etudiant', favorites: 'etudiant', company: 'entreprise', university: 'universite' };
    if (space && roleBySpace[space] && ready) {
      try {
        const current = await requireRole([roleBySpace[space]]);
        if (current) {
          const label = document.querySelector('.header-user .user-label');
          if (label) label.textContent = current.display_name;
          const switchLink = document.querySelector('.header-user .switch-link');
          if (switchLink) {
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'switch-link'; button.textContent = 'Se déconnecter';
            button.addEventListener('click', async () => { const { error } = await client.auth.signOut(); if (!error) location.assign('index.html'); });
            switchLink.replaceWith(button);
          }
        }
      } catch { location.replace('connexion.html'); }
    }
    if (ready) {
      await loadOffers();
      await loadPrivateLists();
      const requestedOffer = new URLSearchParams(location.search).get('apply');
      if (requestedOffer && document.body.dataset.space === 'student' && /^[0-9a-f-]{36}$/i.test(requestedOffer)) {
        const card = document.querySelector(`[data-offer-id="${requestedOffer}"]`);
        if (card) {
          window.pendingSupabaseOfferId = requestedOffer;
          document.querySelector('#apply-offer-title').textContent = card.querySelector('h3').textContent;
          document.querySelector('#apply-dialog')?.showModal();
        }
      }
      const applicationForm = document.querySelector('#apply-form');
      if (applicationForm) applicationForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!applicationForm.reportValidity() || !window.pendingSupabaseOfferId) return;
        const submit = applicationForm.querySelector('[type="submit"]'); submit.disabled = true;
        try {
          const file = applicationForm.querySelector('input[type="file"]').files[0];
          const cvPath = await window.StageMatch.uploadCv(file);
          const result = await window.StageMatch.apply({ offerId: window.pendingSupabaseOfferId, cvPath, message: new FormData(applicationForm).get('message') });
          if (result.error) throw result.error;
          document.querySelector('#apply-dialog').close(); applicationForm.reset();
          alert('Candidature envoyée. Le suivi apparaîtra dans Mes candidatures.');
        } catch (error) { alert(error.message || 'La candidature n’a pas pu être envoyée. Le CV déposé reste dans votre espace privé.'); }
        finally { submit.disabled = false; }
      });
      if (document.body.dataset.space === 'university') {
        document.querySelectorAll('#invite-student, #partner-info').forEach(node => { node.disabled = true; node.title = 'Cette fonction nécessite une association explicite et un consentement.'; });
      }
      
      
if (document.body.dataset.space === 'company') {
  const result = await loadCompanyOffers();

const offerDialog = document.querySelector('#offer-dialog');
const offerForm = offerDialog?.querySelector('form');

document.querySelectorAll('#new-offer, #new-offer-secondary').forEach(button => {
  button.disabled = false;
  button.addEventListener('click', () => offerDialog?.showModal());
});

if (offerForm) {
  offerForm.addEventListener('submit', async event => {
    event.preventDefault();

    if (!offerForm.reportValidity()) return;

    const data = new FormData(offerForm);
    const submitButton = offerForm.querySelector('button[value="publish"]');

    submitButton.disabled = true;
    submitButton.textContent = 'Publication...';

    const result = await window.StageMatch.createOffer({
      title: data.get('title'),
      domain: data.get('sector'),
      location: data.get('location'),
      description: data.get('description')
    });

    submitButton.disabled = false;
    submitButton.textContent = 'Publier l’offre';

    if (result.error) {
      alert('Erreur lors de la publication : ' + result.error.message);
      return;
    }

    offerDialog.close();
    offerForm.reset();

    alert('Votre offre a été publiée avec succès !');
    location.reload();
  });
}


  // Les exemples HTML restent visibles si l'entreprise
  // n'a pas encore de données réelles.
  if (!result.error && result.data?.length) {
    const offers = result.data;

    const activeOffers = offers.filter(
      offer => offer.status === 'published'
    ).length;

    const totalApplications = offers.reduce(
      (total, offer) => total + (offer.applications || []).length,
      0
    );

    const pendingApplications = offers.reduce(
      (total, offer) => total +
        (offer.applications || []).filter(
          application => application.status === 'envoyee'
        ).length,
      0
    );

    const stats = document.querySelectorAll('.stats-grid .stat-value');

    if (stats[0]) stats[0].textContent = String(activeOffers).padStart(2, '0');
    if (stats[1]) stats[1].textContent = String(totalApplications).padStart(2, '0');
    if (stats[2]) stats[2].textContent = String(pendingApplications).padStart(2, '0');
    if (stats[3]) stats[3].textContent = '—';

    const notes = document.querySelectorAll('.stats-grid .stat-note');

    if (notes[0]) notes[0].textContent = 'Offres publiées';
    if (notes[1]) notes[1].textContent = 'Candidatures reçues';
    if (notes[2]) notes[2].textContent = 'Candidatures à examiner';
    if (notes[3]) notes[3].textContent = 'Matching automatique non activé';

    const offersCount = document.querySelector(
      '.main-nav a[href="#offres"] .nav-count'
    );
    const applicationsCount = document.querySelector(
      '.main-nav a[href="#candidatures"] .nav-count'
    );

    if (offersCount) offersCount.textContent = String(offers.length);
    if (applicationsCount) applicationsCount.textContent = String(totalApplications);

    const notice = document.querySelector('.demo-notice span');
    if (notice) {
      notice.textContent =
        'Les offres et chiffres affichés proviennent de votre compte. Les profils étudiants présentés restent des exemples de démonstration.';
    }
  }
}


      if (document.body.dataset.space === 'student') {
        const matchPanel = document.querySelector('.match-panel');
        if (matchPanel) matchPanel.innerHTML = '<div class="data-placeholder">Le score de compatibilité apparaîtra quand votre profil et les critères d’une offre seront renseignés. Aucun score n’est calculé ici.</div>';
      }
    }
  });
})();
