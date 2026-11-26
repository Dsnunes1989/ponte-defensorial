(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const states = [...PONTE.states].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  let selected = null;
  let recipients = new Set();
  let copyRevision = 0;
  const integratedDirectory = "https://www.condege.org.br/portal/servicos/1027/peticionamento-integrado/";
  const purpose = () => document.querySelector('input[name="purpose"]:checked').value;
  const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function node(tag, className, text) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (text) result.textContent = text;
    return result;
  }
  function anchor(url, title) {
    const result = node("a", "source", title);
    result.href = url;
    result.target = "_blank";
    result.rel = "noopener noreferrer";
    return result;
  }
  function addresses() {
    return (selected?.contacts || []).filter(c => eligible(c) && recipients.has(c.email)).map(c => c.email);
  }
  function eligible(contact) { return contact.purposes.includes(purpose()); }
  function contactEntry(c) {
    const entry = node("div", "catalog-entry");
    entry.append(node("strong", "", c.title), node("span", "contact-mail", c.email),
      node("p", "", c.note), anchor(c.source, "Fonte · " + new URL(c.source).hostname));
    return entry;
  }
  function contactGroup(container, title, contacts) {
    if (!contacts.length) return;
    container.append(node("h4", "", title), ...contacts.map(contactEntry));
  }
  function otherChannels(container, s) {
    contactGroup(container, "Canais para consulta", s.contacts.filter(c => !c.purposes.length));
    const procedure = node("div", "catalog-entry");
    const info = s.integrated;
    procedure.append(node("h4", "", "Peticionamento integrado"),
      node("p", "", info.note || "Canal exclusivo do procedimento de cooperação. Confira as condições antes de encaminhar uma peça."));
    for (const address of info.emails) procedure.append(node("span", "contact-mail", address));
    procedure.append(anchor(info.source || integratedDirectory, "Consultar o procedimento"));
    container.append(procedure);
  }
  function chooseDefaults() {
    const candidates = (selected?.contacts || []).filter(eligible);
    const matches = candidates.length === 1 ? candidates : candidates.filter(c => c.recommend.includes(purpose()));
    recipients = new Set(matches.length === 1 ? [matches[0].email] : []);
  }
  function clearCopy() {
    copyRevision++;
    $("manual").hidden = true;
    $("manual").value = "";
    $("feedback").textContent = "";
  }
  function displayRecipients() {
    const mails = addresses();
    $("recipient").textContent = mails.length ? mails.join("\n") : selected ? "Em aberto" : "Selecione uma Defensoria";
    $("copy-recipient").disabled = !mails.length;
    $("recipient-warning").hidden = !selected || mails.length === 1;
    $("recipient-warning").textContent = mails.length > 1
      ? "Cada órgão marcado receberá o mesmo texto. Confira se todos precisam dos dados."
      : "Minuta sem destinatário. Indique o órgão competente no seu e-mail antes de enviar.";
    refreshActions();
  }
  function renderContacts() {
    const box = $("contacts"), sources = $("source-list");
    box.replaceChildren();
    $("guidance").replaceChildren();
    $("guidance").hidden = true;
    sources.replaceChildren();
    $("other-contacts").hidden = !selected;
    $("jump-draft").hidden = !selected;
    if (!selected) {
      $("contact-hint").textContent = "Selecione a UF para ver os órgãos disponíveis.";
      return;
    }
    $("other-heading").textContent = "Outros e-mails · " + selected.name;
    contactGroup(sources, "Outras áreas de atuação", selected.contacts.filter(c => c.purposes.length && !eligible(c)));
    otherChannels(sources, selected);
    const candidates = selected.contacts.filter(eligible);
    $("contact-hint").textContent = !candidates.length
      ? "Ainda não temos um e-mail confirmado para este tipo de pedido."
      : recipients.size ? "Destinatário já marcado. Confira a abrangência antes de usar."
      : "Marque apenas os órgãos com atribuição para o caso. Confira a abrangência de cada contato.";
    if (selected.guidance || !candidates.length) {
      const guide = $("guidance");
      const info = candidates.length ? selected.guidance : null;
      if (info) guide.append(node("p", "", info.text));
      guide.append(anchor(info?.source || selected.portal, info?.label || "Abrir o site da Defensoria · " + selected.uf));
      if (!candidates.length && purpose() === "copia" && selected.contacts.some(c => c.purposes.includes("localizar"))) {
        const locate = node("button", "btn", "Pedir o contato da unidade responsável");
        locate.type = "button";
        locate.onclick = () => {
          const radio = document.querySelector('input[value="localizar"]');
          radio.click();
          radio.focus();
        };
        guide.append(document.createElement("br"), locate);
      }
      guide.hidden = false;
    }
    for (const c of candidates) {
      const label = node("label", "contact-item");
      const check = node("input");
      check.type = "checkbox";
      check.checked = recipients.has(c.email);
      check.autocomplete = "off";
      const info = node("span", "contact-info");
      info.append(node("strong", "", c.title), node("span", "contact-mail", c.email), node("small", "", c.note));
      label.append(check, info);
      check.addEventListener("change", () => {
        if (check.checked) recipients.add(c.email); else recipients.delete(c.email);
        $("contact-hint").textContent = recipients.size ? "Seleção manual. Confira os destinatários no campo Para." : "Nenhum destinatário marcado.";
        clearCopy();
        displayRecipients();
      });
      const item = node("div", "candidate");
      item.append(label, anchor(c.source, "Consultar fonte"));
      box.append(item);
    }
  }
  function renderDraft() {
    clearCopy();
    const model = PONTE.templates[purpose()];
    $("subject").textContent = selected ? model.subject : "Escolha a UF de destino.";
    const body = $("body");
    body.replaceChildren();
    if (selected) {
      for (const part of model.body.split(/(\[[^\]\n]+\])/g)) {
        body.append(part.startsWith("[") ? node("mark", "fill-in", part) : document.createTextNode(part));
      }
    } else {
      body.textContent = "O modelo aparecerá aqui após a escolha da UF.";
    }
    displayRecipients();
  }
  function changeDestination() {
    selected = states.find(s => s.uf === $("dest").value) || null;
    $("other-contacts").open = false;
    chooseDefaults();
    renderContacts();
    renderDraft();
  }
  function refreshActions() {
    const model = PONTE.templates[purpose()];
    $("copy-subject").disabled = !selected;
    $("copy-body").disabled = !selected;
    $("copy-all").disabled = !selected;
    // Only public catalog addresses and immutable template constants may reach a URI.
    const recipientsList = addresses();
    const urls = {
      mail: "mailto:" + recipientsList.join(","),
      gmail: "https://mail.google.com/mail/",
      outlook: "https://outlook.office.com/mail/deeplink/compose"
    };
    for (const provider of Object.keys(urls)) {
      const a = $("open-" + provider);
      if (!selected) { a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); continue; }
      const params = new URLSearchParams();
      if (provider === "gmail") { params.set("view","cm"); params.set("fs","1"); }
      if (provider !== "mail" && recipientsList.length) params.set("to", recipientsList.join(provider === "outlook" ? ";" : ","));
      params.set(provider === "gmail" ? "su" : "subject", model.subject);
      params.set("body", provider === "mail" ? model.body.replace(/\n/g, "\r\n") : model.body);
      const query = params.toString().replace(/\+/g, "%20");
      a.href = urls[provider] + (query ? "?" + query : "");
      a.removeAttribute("aria-disabled");
    }
    $("shortcut-hint").textContent = selected ? "Abra o modelo na conta institucional ou use os botões de cópia." : "Escolha a UF para habilitar os atalhos.";
  }
  for (const s of states) $("dest").add(new Option(s.name + " (" + s.uf + ")", s.uf));
  $("dest").addEventListener("change", changeDestination);
  // Native selection and the copy buttons both put plain text on the clipboard.
  document.querySelector(".message-paper").addEventListener("copy", event => {
    const selection = window.getSelection();
    if (!event.clipboardData || !selection || selection.isCollapsed) return;
    event.clipboardData.setData("text/plain", selection.toString());
    event.preventDefault();
  });
  $("jump-draft").addEventListener("click", () => {
    $("draft-title").focus({preventScroll:true});
    document.querySelector(".draft-panel").scrollIntoView();
  });
  for (const radio of document.querySelectorAll('input[name="purpose"]')) {
    radio.autocomplete = "off";
    radio.addEventListener("change", () => { chooseDefaults(); renderContacts(); renderDraft(); });
  }
  async function copy(text) {
    clearCopy();
    if (!text) return;
    const current = copyRevision;
    try {
      await navigator.clipboard.writeText(text);
      if (copyRevision === current) $("feedback").textContent = "Copiado para a área de transferência.";
    } catch {
      if (copyRevision !== current) return;
      $("manual").hidden = false;
      $("manual").value = text;
      $("manual").focus();
      $("manual").select();
      $("feedback").textContent = "Texto selecionado para cópia manual. Use Copiar no dispositivo.";
    }
  }
  $("copy-recipient").onclick = () => copy(addresses().join(", "));
  $("copy-subject").onclick = () => copy(PONTE.templates[purpose()].subject);
  $("copy-body").onclick = () => copy(PONTE.templates[purpose()].body);
  $("copy-all").onclick = () => copy([addresses().length ? "Para: " + addresses().join(", ") : "", "Assunto: " + PONTE.templates[purpose()].subject, "\n" + PONTE.templates[purpose()].body].filter(Boolean).join("\n"));
  function directory() {
    const term = normalize($("search").value.trim());
    const results = states.filter(s => normalize([s.uf, s.name, ...s.contacts.flatMap(c => [c.title,c.email]), ...s.integrated.emails].join(" ")).includes(term));
    const list = $("rows");
    list.replaceChildren();
    for (const s of results) {
      const row = node("div","dir-row");
      row.setAttribute("role","listitem");
      const name = node("div","state");
      name.append(node("span","uf",s.uf), node("span","",s.name));
      const details = node("details", "directory-details");
      const count = s.contacts.length + s.integrated.emails.length;
      const summary = node("summary", "", count === 1 ? "Ver 1 e-mail e fonte" : "Ver " + count + " e-mails e fontes");
      summary.setAttribute("aria-label", summary.textContent + " · " + s.name);
      const panel = node("div", "directory-contacts");
      contactGroup(panel, "Destinatários por finalidade", s.contacts.filter(c => c.purposes.length));
      otherChannels(panel, s);
      panel.append(anchor(s.portal, "Site da Defensoria · " + s.uf));
      details.append(summary,panel);
      if (term && !normalize(s.uf + " " + s.name).includes(term)) details.open = true;
      const open = node("button","btn","Usar no gerador");
      open.type = "button";
      open.setAttribute("aria-label","Usar " + s.name + " no gerador");
      open.onclick = () => {
        if ($("dest").value !== s.uf) { $("dest").value = s.uf; changeDestination(); }
        location.hash = "gerador";
      };
      row.append(name, details, open);
      list.append(row);
    }
    if (!results.length) list.append(node("p","empty-search","Nenhum resultado. Tente uma UF, um órgão ou um e-mail."));
    $("dir-status").textContent = results.length + " UFs encontradas.";
  }
  $("search").addEventListener("input", directory);
  function route(focus = true) {
    const view = ["#diretorio","#sobre"].includes(location.hash) ? location.hash.slice(1) : "gerador";
    for (const id of ["gerador","diretorio","sobre"]) {
      $(id === "gerador" ? "vista-gerador" : id).hidden = view !== id;
      const a = document.querySelector('.navlinks a[href="#' + id + '"]');
      if (view === id) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current");
    }
    if (focus) {
      const target = view === "gerador" ? (location.hash === "#gerador" ? $("dest") : $("conteudo")) : $(view === "diretorio" ? "dir-title" : "about-title");
      target.focus({preventScroll:true});
      if (target === $("dest")) $("gerador").scrollIntoView(); else window.scrollTo(0,0);
    }
  }
  document.querySelector(".skip").addEventListener("click", e => { e.preventDefault(); $("conteudo").focus(); });
  window.addEventListener("hashchange", () => route());
  function reset() {
    $("dest").value = "";
    $("search").value = "";
    document.querySelector('input[value="copia"]').checked = true;
    changeDestination();
    directory();
  }
  $("reset").onclick = () => { reset(); $("dest").focus(); $("contact-hint").textContent = "Seleção apagada. Selecione uma UF para começar."; };
  window.addEventListener("pagehide", reset);
  window.addEventListener("pageshow", () => { reset(); route(false); });
  if (PONTE.corrections.active && PONTE.corrections.email) {
    const a = node("a","", "Comunicar uma correção por e-mail");
    a.href = "mailto:" + PONTE.corrections.email + "?subject=" + encodeURIComponent("Correção do diretório da Ponte") + "&body=" + encodeURIComponent("UF e órgão:\nFonte pública da correção:\n\nSomente informações do diretório.");
    $("contact-feedback").replaceChildren(a);
  }
  reset();
  route(false);
})();
