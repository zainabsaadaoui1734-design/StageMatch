(() => {
  const status = document.querySelector('#admin-status');
  const content = document.querySelector('#admin-content');
  const client = window.StageMatch?.client;
  let currentUser = null;
  let organizations = [];

  const setMessage = (node, message, kind = '') => {
    if (!node) return;
    node.textContent = message;
    node.hidden = false;
    node.classList.toggle('is-error', kind === 'error');
    node.classList.toggle('is-success', kind === 'success');
  };
  const cell = (row, value) => {
    const td = document.createElement('td');
    td.textContent = value == null || value === '' ? '—' : String(value);
    row.append(td);
    return td;
  };
  const date = value => value ? new Date(value).toLocaleDateString('fr-FR') : '—';
  const fillRows = (target, rows, makeRow, emptyLabel) => {
    target.replaceChildren();
    if (!rows?.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = target.closest('table').querySelectorAll('thead th').length;
      td.className = 'admin-empty';
      td.textContent = emptyLabel;
      tr.append(td); target.append(tr); return;
    }
    rows.forEach(item => target.append(makeRow(item)));
  };

  async function loadAccounts() {
    const { data, error } = await client.rpc('admin_list_accounts');
    if (error) throw error;
    document.querySelector('#account-count').textContent = data.length;
    fillRows(document.querySelector('#accounts-body'), data, item => {
      const row = document.createElement('tr');
      cell(row, item.display_name); cell(row, item.email); cell(row, item.role);
      cell(row, item.institution || item.organization_name);
      cell(row, [item.study_level, item.specialty, item.region, item.organization_detail].filter(Boolean).join(' · '));
      cell(row, date(item.account_created_at)); cell(row, item.email_confirmed_at ? 'Oui' : 'Non');
      return row;
    }, 'Aucun compte utilisateur.');
  }

  async function loadOrganizations() {
    const { data, error } = await client.from('organizations').select('id,name,organization_type,sector_or_department,created_at,offers(id)').order('created_at', { ascending: false });
    if (error) throw error;
    organizations = data || [];
    const select = document.querySelector('#offer-form [name="organization"]');
    select.replaceChildren(new Option('Choisir une entreprise', ''));
    organizations.filter(org => org.organization_type === 'entreprise').forEach(org => select.add(new Option(org.name, org.id)));
    const companies = organizations.filter(org => org.organization_type === 'entreprise');
    fillRows(document.querySelector('#organizations-body'), companies, item => {
      const row = document.createElement('tr');
      cell(row, item.name); cell(row, item.organization_type); cell(row, item.sector_or_department); cell(row, date(item.created_at));
      const action = document.createElement('td');
      const button = document.createElement('button'); button.type = 'button'; button.className = 'admin-delete-button'; button.textContent = 'Supprimer';
      button.disabled = Boolean(item.offers?.length);
      if (button.disabled) button.title = 'Supprimez d’abord les offres liées à cette entreprise.';
      button.addEventListener('click', async () => {
        if (!window.confirm(`Supprimer l’entreprise « ${item.name} » ?`)) return;
        const { error: deleteError } = await client.from('organizations').delete().eq('id', item.id);
        if (deleteError) { setMessage(document.querySelector('#organization-message'), `Suppression impossible : ${deleteError.message}`, 'error'); return; }
        setMessage(document.querySelector('#organization-message'), 'Entreprise supprimée.', 'success');
        await loadOrganizations();
      });
      action.append(button); row.append(action);
      return row;
    }, 'Aucune entreprise ajoutée.');
  }

  async function loadUniversities() {
    const { data, error } = await client.from('organizations').select('id,name,organization_type,sector_or_department,created_at,profiles(display_name)').eq('organization_type', 'universite').order('created_at', { ascending: false });
    if (error) throw error;
    document.querySelector('#university-count').textContent = data.length;
    fillRows(document.querySelector('#universities-body'), data, item => {
      const row = document.createElement('tr');
      cell(row, item.name); cell(row, item.profiles?.display_name); cell(row, item.sector_or_department); cell(row, date(item.created_at));
      return row;
    }, 'Aucune université enregistrée pour le moment.');
  }

  async function loadOffers() {
    const { data, error } = await client.from('offers').select('id,title,domain,location,status,created_at,organizations(name),applications(id)').order('created_at', { ascending: false });
    if (error) throw error;
    fillRows(document.querySelector('#offers-body'), data, item => {
      const row = document.createElement('tr');
      cell(row, item.title); cell(row, item.organizations?.name); cell(row, item.domain); cell(row, item.location); cell(row, item.status); cell(row, date(item.created_at));
      const action = document.createElement('td');
      const button = document.createElement('button'); button.type = 'button'; button.className = 'admin-delete-button'; button.textContent = 'Supprimer';
      button.disabled = Boolean(item.applications?.length);
      if (button.disabled) button.title = 'Une candidature est liée à cette offre.';
      button.addEventListener('click', async () => {
        if (!window.confirm(`Supprimer l’offre « ${item.title} » ?`)) return;
        const { error: deleteError } = await client.from('offers').delete().eq('id', item.id);
        if (deleteError) { setMessage(document.querySelector('#offer-message'), `Suppression impossible : ${deleteError.message}`, 'error'); return; }
        setMessage(document.querySelector('#offer-message'), 'Offre supprimée.', 'success');
        await loadOffers(); await loadOrganizations();
      });
      action.append(button); row.append(action);
      return row;
    }, 'Aucune offre ajoutée.');
  }

  async function loadApplications() {
    const { data, error } = await client.rpc('admin_list_applications');
    if (error) throw error;
    fillRows(document.querySelector('#applications-body'), data, item => {
      const row = document.createElement('tr');
      cell(row, item.student_name); cell(row, item.student_email); cell(row, item.offer_title); cell(row, item.organization_name); cell(row, item.application_status); cell(row, item.application_message);
      const cvCell = document.createElement('td');
      if (item.cv_path) {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'admin-cv-button'; button.textContent = 'Ouvrir le CV';
        button.addEventListener('click', async () => {
          const cvTab = window.open('about:blank', '_blank');
          if (!cvTab) { setMessage(status, 'Autorisez les fenêtres contextuelles pour ouvrir le CV.', 'error'); return; }
          cvTab.opener = null;
          button.disabled = true;
          const { data: signed, error: cvError } = await client.storage.from('private-cvs').createSignedUrl(item.cv_path, 60);
          button.disabled = false;
          if (cvError) { cvTab.close(); setMessage(status, `CV non accessible : ${cvError.message}`, 'error'); return; }
          cvTab.location.href = signed.signedUrl;
        });
        cvCell.append(button);
      } else cvCell.textContent = '—';
      row.append(cvCell); cell(row, date(item.submitted_at));
      return row;
    }, 'Aucune candidature reçue.');
  }

  async function refresh() {
    if (!client) return;
    status.classList.remove('is-error');
    status.textContent = 'Chargement des données…';
    try {
      await Promise.all([loadAccounts(), loadOrganizations(), loadUniversities(), loadOffers(), loadApplications()]);
      status.textContent = `Connectée : ${currentUser.email}`;
    } catch (error) { setMessage(status, `Impossible de charger les données : ${error.message}`, 'error'); }
  }

  document.querySelectorAll('[data-admin-tab]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-admin-tab]').forEach(tab => tab.classList.toggle('is-active', tab === button));
    document.querySelectorAll('[data-admin-panel]').forEach(panel => {
      const active = panel.dataset.adminPanel === button.dataset.adminTab;
      panel.hidden = !active; panel.classList.toggle('is-active', active);
    });
  }));
  document.querySelector('#admin-refresh').addEventListener('click', refresh);
  document.querySelector('#admin-signout').addEventListener('click', async () => { await window.StageMatch.signOut(); location.assign('connexion.html'); });

  document.querySelector('#organization-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget; const data = new FormData(form); const message = document.querySelector('#organization-message');
    const { error } = await client.from('organizations').insert({ owner_id: currentUser.id, organization_type: 'entreprise', name: String(data.get('name')).trim(), sector_or_department: String(data.get('detail') || '').trim() || null });
    if (error) { setMessage(message, error.message, 'error'); return; }
    form.reset(); setMessage(message, 'Entreprise ajoutée.', 'success'); await loadOrganizations();
  });

  document.querySelector('#offer-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget; const data = new FormData(form); const message = document.querySelector('#offer-message');
    const duration = String(data.get('duration') || '').trim();
    const skills = String(data.get('skills') || '').split(',').map(skill => skill.trim()).filter(Boolean);
    const payload = {
      organization_id: data.get('organization'), title: String(data.get('title')).trim(), description: String(data.get('description')).trim(),
      domain: String(data.get('domain') || '').trim() || null, location: String(data.get('location') || '').trim() || null,
      work_mode: data.get('work_mode') || null, duration_months: duration ? Number(duration) : null,
      skills, deadline: data.get('deadline') || null, status: data.get('status')
    };
    const { error } = await client.from('offers').insert(payload);
    if (error) { setMessage(message, error.message, 'error'); return; }
    form.reset(); setMessage(message, 'Offre créée. Les offres publiées apparaissent dans l’espace étudiant.', 'success'); await loadOffers();
  });

  (async () => {
    if (!window.StageMatch?.ready) { setMessage(status, 'Configurez Supabase avant d’ouvrir cette page.', 'error'); return; }
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) { setMessage(status, 'Connectez-vous avec le compte administrateur.', 'error'); return; }
    currentUser = user;
    const { data: isAdmin, error: adminError } = await client.rpc('is_stagematch_admin');
    if (adminError || !isAdmin) { setMessage(status, 'Accès refusé. Cette page est réservée au compte administrateur.', 'error'); return; }
    document.querySelector('#admin-user-label').textContent = user.email;
    content.hidden = false;
    await refresh();
  })();
})();
