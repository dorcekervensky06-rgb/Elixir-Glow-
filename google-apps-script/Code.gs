const SPREADSHEET_ID = '1NQtPyzoJanUgMKoouFjVO7ncQ4jC5If7m4ZG_akRvCs';
const SHEETS = {
  Produits: ['id','nom','categorie','type','description','prix','stock','image','statut','date_creation'],
  Commandes: ['id','nom_client','telephone','adresse','zone','produits_json','quantite_totale','total','statut','paiement','notes','date'],
  Clients: ['id','nom','telephone','adresse','historique_commandes','date_creation'],
  Stock: ['id_produit','nom','stock_initial','entrees','sorties','stock_disponible','date_maj'],
  Ventes: ['date','numero_commande','montant','cout','benefice']
};

function setupElixirGlow() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  Object.keys(SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold');
    }
  });
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt('Sécurité Elixir Glow', 'Créez un code administrateur long et unique. Il ne sera pas publié dans le site.', ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() === ui.Button.OK && response.getResponseText().trim().length >= 12) {
    PropertiesService.getScriptProperties().setProperty('ELIXIR_ADMIN_TOKEN', response.getResponseText().trim());
    ui.alert('Configuration terminée. Conservez ce code en lieu sûr.');
  } else if (response.getSelectedButton() === ui.Button.OK) {
    ui.alert('Le code doit contenir au moins 12 caractères. Relancez setupElixirGlow().');
  }
  return 'Onglets initialisés sans effacer les données existantes.';
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'getProducts';
    if (action === 'getProducts') return json_({ ok: true, products: getProducts_() });
    if (!authorized_(e && e.parameter && e.parameter.token)) return json_({ ok: false, error: 'Accès administrateur refusé.' });
    if (action === 'getOrders') return json_({ ok: true, orders: getOrders_() });
    if (action === 'getStock') return json_({ ok: true, stock: getStock_() });
    if (action === 'getSales') return json_({ ok: true, sales: getSales_() });
    return json_({ ok: false, error: 'Action inconnue.' });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;
    if (action === 'createOrder') return json_({ ok: true, order: createOrder_(body.order || {}) });
    if (!authorized_(body.token)) return json_({ ok: false, error: 'Accès administrateur refusé.' });
    if (action === 'getOrders') return json_({ ok: true, orders: getOrders_() });
    if (action === 'getStock') return json_({ ok: true, stock: getStock_() });
    if (action === 'getSales') return json_({ ok: true, sales: getSales_() });
    if (action === 'addProduct') return json_({ ok: true, product: addProduct_(body.product || {}) });
    if (action === 'updateProduct') return json_({ ok: true, product: updateProduct_(body.product || {}) });
    if (action === 'deleteProduct') return json_({ ok: true, deleted: deleteProduct_(body.id) });
    if (action === 'updateOrderStatus') return json_({ ok: true, order: updateOrderStatus_(body.id, body.status) });
    return json_({ ok: false, error: 'Action inconnue.' });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
}

function getProducts_() {
  return rows_('Produits').filter(r => String(r.statut || 'actif').toLowerCase() !== 'supprime').map(r => ({
    id: String(r.id), name: r.nom, category: r.categorie, type: r.type, description: r.description,
    price: Number(r.prix) || 0, stock: Number(r.stock) || 0, image: r.image || '', status: r.statut || 'actif'
  }));
}
function addProduct_(p) {
  validateProduct_(p);
  const id = String(p.id || Utilities.getUuid());
  if (findRow_('Produits', 'id', id)) throw new Error('Cet identifiant produit existe déjà.');
  const sh = sheet_('Produits');
  sh.appendRow([id,p.name,p.category,p.type || 'Autre',p.description || '',Number(p.price),Number(p.stock),p.image || '', 'actif',new Date()]);
  sheet_('Stock').appendRow([id,p.name,Number(p.stock),0,0,Number(p.stock),new Date()]);
  return Object.assign({}, p, { id });
}
function updateProduct_(p) {
  if (!p.id) throw new Error('Identifiant produit manquant.');
  validateProduct_(p);
  const found = findRow_('Produits','id',String(p.id));
  if (!found) throw new Error('Produit introuvable.');
  const sh = sheet_('Produits');
  const old = sh.getRange(found,1,1,SHEETS.Produits.length).getValues()[0];
  sh.getRange(found,1,1,SHEETS.Produits.length).setValues([[String(p.id),p.name,p.category,p.type || old[3],p.description || '',Number(p.price),Number(p.stock),p.image || '',p.status || 'actif',old[9] || new Date()]]);
  syncStock_(String(p.id),p.name,Number(p.stock));
  return p;
}
function deleteProduct_(id) {
  if (!id) throw new Error('Identifiant produit manquant.');
  const row = findRow_('Produits','id',String(id));
  if (!row) return false;
  sheet_('Produits').getRange(row,9).setValue('supprime');
  return true;
}
function createOrder_(o) {
  if (!o.customer || !o.customer.name || !o.customer.phone || !Array.isArray(o.items) || !o.items.length) throw new Error('Informations de commande incomplètes.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const current = getProducts_();
    const requested = {};
    o.items.forEach(i => { const key=String(i.id); requested[key]=(requested[key]||0)+Math.max(1,Math.floor(Number(i.qty)||1)); });
    let total=0, qty=0;
    const items=Object.keys(requested).map(id => {
      const p=current.find(x=>String(x.id)===id), n=requested[id];
      if(!p || Number(p.stock)<n) throw new Error('Stock insuffisant pour '+(p?p.name:'un produit'));
      total += Number(p.price)*n; qty += n;
      return {id:p.id,name:p.name,qty:n,price:Number(p.price)};
    });
    items.forEach(i => {
      const row=findRow_('Produits','id',String(i.id)), sh=sheet_('Produits');
      const stock=Number(sh.getRange(row,7).getValue())-i.qty;
      sh.getRange(row,7).setValue(stock); syncStock_(String(i.id),i.name,stock,true,i.qty);
    });
    const id=String(o.id||('EG-'+Date.now())), date=new Date(), c=o.customer;
    sheet_('Commandes').appendRow([id,c.name,c.phone,[c.address,c.area].filter(Boolean).join(', '),c.area||'',JSON.stringify(items),qty,total,'Nouvelle',c.payment||'Paiement à la livraison',c.notes||'',date]);
    upsertClient_(c,id); sheet_('Ventes').appendRow([date,id,total,'','']);
    return {id,date:date.toISOString(),customer:c,items,total,status:'Nouvelle'};
  } finally { lock.releaseLock(); }
}
function getOrders_() {
  return rows_('Commandes').map(r => ({ id:String(r.id), date:r.date, customer:{name:r.nom_client,phone:r.telephone,address:r.adresse,area:r.zone,payment:r.paiement,notes:r.notes}, items:parseJson_(r.produits_json), total:Number(r.total)||0, status:r.statut }));
}
function updateOrderStatus_(id,status) {
  const allowed = ['Nouvelle','Confirmée','En préparation','Livrée','Annulée'];
  if (!allowed.includes(status)) throw new Error('Statut invalide.');
  const row = findRow_('Commandes','id',String(id)); if (!row) throw new Error('Commande introuvable.');
  sheet_('Commandes').getRange(row,9).setValue(status);
  return {id,status};
}
function getStock_() { return rows_('Stock'); }
function getSales_() { return rows_('Ventes'); }
function upsertClient_(c,orderId) {
  const sh=sheet_('Clients'), row=findRow_('Clients','telephone',String(c.phone));
  if (row) { const cell=sh.getRange(row,5), prev=String(cell.getValue()||''); cell.setValue(prev ? prev + ',' + orderId : orderId); sh.getRange(row,2,1,3).setValues([[c.name,c.phone,[c.address,c.area].filter(Boolean).join(', ')]]); }
  else sh.appendRow([Utilities.getUuid(),c.name,c.phone,[c.address,c.area].filter(Boolean).join(', '),orderId,new Date()]);
}
function syncStock_(id,name,available,isEntry,amount) {
  const sh=sheet_('Stock'), row=findRow_('Stock','id_produit',id);
  if (!row) sh.appendRow([id,name,available,0,0,available,new Date()]);
  else {
    if (isEntry) sh.getRange(row,5).setValue(Number(sh.getRange(row,5).getValue())+(amount||0));
    sh.getRange(row,2).setValue(name); sh.getRange(row,6).setValue(available); sh.getRange(row,7).setValue(new Date());
  }
}
function validateProduct_(p) {
  if (!p.name || !p.category || !['Femme','Homme','Enfant','Unisexe'].includes(p.category)) throw new Error('Nom ou catégorie invalide.');
  if (!Number.isFinite(Number(p.price)) || Number(p.price)<0 || !Number.isFinite(Number(p.stock)) || Number(p.stock)<0) throw new Error('Prix ou stock invalide.');
}
function authorized_(token) { const expected=PropertiesService.getScriptProperties().getProperty('ELIXIR_ADMIN_TOKEN'); return !!expected && String(token||'')===expected; }
function rows_(name) {
  const sh=sheet_(name), values=sh.getDataRange().getValues(); if(values.length<2)return [];
  const headers=values[0].map(String);
  return values.slice(1).filter(r=>r.some(v=>v!=='' && v!==null)).map(r=>headers.reduce((o,h,i)=>(o[h]=r[i] instanceof Date?r[i].toISOString():r[i],o),{}));
}
function sheet_(name) { const sh=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(name); if(!sh)throw new Error('Onglet manquant : '+name+'. Exécutez setupElixirGlow().'); return sh; }
function findRow_(name,header,value) { const sh=sheet_(name), data=sh.getDataRange().getValues(), col=data[0].indexOf(header); if(col<0)return 0; for(let i=1;i<data.length;i++)if(String(data[i][col])===String(value))return i+1; return 0; }
function parseJson_(s) { try{return JSON.parse(s||'[]')}catch(_){return []} }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
