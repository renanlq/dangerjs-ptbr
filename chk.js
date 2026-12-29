(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const src = (id) => { const el = document.getElementById("src-" + id); return el ? el.textContent.replace(/^\n+|\s+$/g, "") : ""; };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* ---------- blocos de código ---------- */
  function renderCode(box, text, name) {
    const lang = box.dataset.lang || "typescript";
    box.innerHTML = '<div class="code-head"><span class="fname"></span><button type="button" class="copy">Copiar</button></div><pre><code></code></pre>';
    $(".fname", box).textContent = name || box.dataset.name || lang;
    const code = $("code", box);
    code.textContent = text;
    code.className = "language-" + lang;
    if (window.hljs) { try { hljs.highlightElement(code); } catch (e) {} }
    const btn = $(".copy", box);
    btn.addEventListener("click", () => {
      const done = () => { btn.textContent = "Copiado"; setTimeout(() => (btn.textContent = "Copiar"), 1600); };
      const fallback = () => {
        const range = document.createRange(); range.selectNodeContents(code);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
        btn.textContent = "Selecionado: Ctrl+C";
      };
      try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
    });
  }
  $$(".code[data-src]").forEach((box) => renderCode(box, src(box.dataset.src)));

  /* ---------- abas do nível 4 ---------- */
  const parts = {
    "tab-cfg": ["cfg", "Constantes, listas de arquivos e dois helpers. <code>looksLikeId</code> reconhece IDs de registro; <code>addedLines</code> transforma o diff estruturado em pares linha e texto, para que as mensagens apareçam inline no PR."],
    "tab-pr": ["pr", "Regras sobre o PR em si. A descrição curta reprova o check porque o revisor e quem fará o deploy precisam saber como testar."],
    "tab-apex": ["apex", "Estrutura (par <code>-meta.xml</code>, teste correspondente) e conteúdo. As verificações de conteúdo olham só as linhas adicionadas, então código legado não gera ruído."],
    "tab-meta": ["meta", "Regras para o restante de <code>force-app/main/default</code>. Como o CI tem a branch do PR em disco, <code>read()</code> lê o XML final de cada arquivo."],
    "tab-dp": ["dp", "Cada JSON alterado em <code>datapacks/</code> é validado: sintaxe, namespace, URLs e IDs. Depois cada pasta <code>&lt;Tipo&gt;/&lt;Nome&gt;</code> é conferida como unidade de deploy."],
    "tab-sum": ["sum", "Um bloco de markdown com o tamanho da mudança por área. Quando o PR mexe nas duas pastas, o comentário lembra a ordem de deploy."],
  };
  function bindTabs(ids, show) {
    ids.forEach((id) => {
      const t = document.getElementById(id);
      t.addEventListener("click", () => {
        ids.forEach((o) => document.getElementById(o).setAttribute("aria-selected", String(o === id)));
        show(id);
      });
    });
    show(ids[0]);
  }
  bindTabs(Object.keys(parts), (id) => {
    $("#panel-text").innerHTML = parts[id][1];
    renderCode($("#panel-code"), src(parts[id][0]));
  });
  renderCode($("#full-code"), ["cfg", "pr", "apex", "meta", "dp", "sum"].map(src).join("\n\n"));

  const ci = {
    "ci-gh": ["gh", ".github/workflows/danger.yml", "Workflow mínimo. <code>pull-requests: write</code> permite o comentário e <code>statuses: write</code> permite marcar o check."],
    "ci-gl": ["gl", ".gitlab-ci.yml", "No GitLab, o objeto do dangerfile muda: troque <code>danger.github.pr</code> por <code>danger.gitlab.mr</code> (campos <code>title</code> e <code>description</code>). As regras de <code>danger.git</code> funcionam igual."],
  };
  bindTabs(Object.keys(ci), (id) => {
    $("#ci-text").innerHTML = ci[id][2];
    renderCode($("#ci-code"), src(ci[id][0]), ci[id][1]);
  });

  /* ---------- índice ativo ---------- */
  const links = $$(".toc a");
  const byId = Object.fromEntries(links.map((a) => [a.getAttribute("href").slice(1), a]));
  links[0].classList.add("active");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.remove("active"));
          byId[e.target.id] && byId[e.target.id].classList.add("active");
        }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    $$("main section").forEach((s) => io.observe(s));
  }

  /* ---------- simulador ---------- */
  const S = "force-app/main/default";
  const meta = (v, tag = "ApexClass") => `<?xml version="1.0" encoding="UTF-8"?>\n<${tag} xmlns="http://soap.sforce.com/2006/04/metadata">\n    <apiVersion>${v}</apiVersion>\n    <status>Active</status>\n</${tag}>`;

  const scenarios = [
    {
      id: "ok", label: "PR saudável",
      hint: "Tudo dentro das regras. Desmarque o arquivo -meta.xml da classe nova para ver uma falha.",
      title: "CRM-1201 Desconto progressivo por volume",
      body: "Adiciona DiscountService para aplicar desconto progressivo em oportunidades acima de 50 unidades. Como testar: rodar DiscountServiceTest.",
      additions: 142, deletions: 8, repo: {},
      files: [
        { path: `${S}/classes/DiscountService.cls`, status: "A", content: "public with sharing class DiscountService {\n    public static Decimal rateFor(Integer quantity) {\n        if (quantity >= 100) return 0.15;\n        if (quantity >= 50) return 0.08;\n        return 0;\n    }\n}" },
        { path: `${S}/classes/DiscountService.cls-meta.xml`, status: "A", content: meta("62.0") },
        { path: `${S}/classes/DiscountServiceTest.cls`, status: "A", content: "@IsTest\nprivate class DiscountServiceTest {\n    @IsTest\n    static void appliesVolumeTiers() {\n        Assert.areEqual(0.15, DiscountService.rateFor(120));\n        Assert.areEqual(0.08, DiscountService.rateFor(60));\n        Assert.areEqual(0, DiscountService.rateFor(10));\n    }\n}" },
        { path: `${S}/classes/DiscountServiceTest.cls-meta.xml`, status: "A", content: meta("62.0") },
      ],
    },
    {
      id: "apex", label: "Apex com problemas",
      hint: "Título sem ticket, descrição curta, ID de fila fixo, debug e teste com SeeAllData. Tente corrigir editando o conteúdo.",
      title: "Ajusta roteamento de casos",
      body: "Corrige fila.",
      additions: 64, deletions: 12, repo: {},
      files: [
        { path: `${S}/classes/CaseRouter.cls`, status: "M", content: "public without sharing class CaseRouter {\n    public static void route(List<Case> cases) {\n        for (Case c : cases) {\n            System.debug('Roteando caso ' + c.Id);\n            if (c.Priority == 'High') {\n                c.OwnerId = '00G5g000004XyZQEA0';\n            }\n        }\n    }\n}" },
        { path: `${S}/classes/CaseRouter.cls-meta.xml`, status: "M", content: meta("52.0") },
        { path: `${S}/classes/LegacyCaseTest.cls`, status: "M", content: "@IsTest(SeeAllData=true)\nprivate class LegacyCaseTest {\n    @IsTest\n    static void routesHighPriority() {\n        Case c = [SELECT Id, Priority FROM Case LIMIT 1];\n        CaseRouter.route(new List<Case>{ c });\n    }\n}" },
        { path: `${S}/classes/CaseRouterTest.cls`, status: "A", on: false, content: "@IsTest\nprivate class CaseRouterTest {\n    @IsTest\n    static void routesHighPriorityToQueue() {\n        Case c = new Case(Priority = 'High');\n        CaseRouter.route(new List<Case>{ c });\n        Assert.isNotNull(c.OwnerId);\n    }\n}" },
      ],
    },
    {
      id: "dp", label: "DataPacks",
      hint: "Integration Procedure inativo, elemento com namespace, URL de sandbox e ID fixo, JSON com vírgula sobrando e um OmniScript sem arquivo principal.",
      title: "CRM-1388 IP de consulta de conta",
      body: "Cria a Integration Procedure crm/GetAccountDetails e o OmniScript de onboarding. Testar pelo preview do OmniStudio.",
      additions: 310, deletions: 22, repo: {},
      files: [
        { path: "datapacks/IntegrationProcedure/crm_GetAccountDetails/crm_GetAccountDetails_DataPack.json", status: "M", content: '{\n  "%vlocity_namespace%__IsActive__c": false,\n  "%vlocity_namespace%__Type__c": "crm",\n  "%vlocity_namespace%__SubType__c": "GetAccountDetails",\n  "Name": "crm/GetAccountDetails/Procedure",\n  "VlocityDataPackType": "SObject",\n  "VlocityRecordSourceKey": "%vlocity_namespace%__OmniScript__c/crm/GetAccountDetails/Procedure"\n}' },
        { path: "datapacks/IntegrationProcedure/crm_GetAccountDetails/crm_GetAccountDetails_Element_HttpGetSegment.json", status: "A", content: '{\n  "Name": "HttpGetSegment",\n  "vlocity_cmt__Type__c": "HTTP Action",\n  "%vlocity_namespace%__PropertySet__c": {\n    "restPath": "https://acme--uat.sandbox.my.salesforce.com/services/apexrest/segment",\n    "defaultAccountId": "0015g00000QxT9bAAF"\n  }\n}' },
        { path: "datapacks/IntegrationProcedure/crm_GetAccountDetails/crm_GetAccountDetails_Element_SetResponse.json", status: "A", content: '{\n  "Name": "SetResponse",\n  "%vlocity_namespace%__Type__c": "Response Action",\n}' },
        { path: "datapacks/OmniScript/crm_Onboarding_English/crm_Onboarding_English_Element_Step1.json", status: "A", content: '{\n  "Name": "Step1",\n  "%vlocity_namespace%__Type__c": "Step"\n}' },
        { path: "datapacks/OmniScript/crm_Onboarding_English/crm_Onboarding_English_DataPack.json", status: "A", on: false, content: '{\n  "%vlocity_namespace%__IsActive__c": true,\n  "%vlocity_namespace%__Type__c": "crm",\n  "%vlocity_namespace%__SubType__c": "Onboarding",\n  "%vlocity_namespace%__Language__c": "English",\n  "VlocityDataPackType": "SObject"\n}' },
      ],
    },
    {
      id: "mix", label: "Metadados mistos",
      hint: "Profile, campo sem descrição, LWC sem testes, Flow, exclusão de classe e um DataRaptor. Marque destructiveChanges.xml e __tests__ para corrigir.",
      title: "CRM-1420 Campo de segmento e card de cliente",
      body: "Adiciona Account.Segment__c, o LWC customerCard, ajusta o Flow de escalonamento e remove o OldAccountHelper.",
      additions: 920, deletions: 40, repo: {},
      files: [
        { path: `${S}/profiles/Sales User.profile-meta.xml`, status: "M", content: '<?xml version="1.0" encoding="UTF-8"?>\n<Profile xmlns="http://soap.sforce.com/2006/04/metadata">\n    <fieldPermissions>\n        <editable>true</editable>\n        <field>Account.Segment__c</field>\n        <readable>true</readable>\n    </fieldPermissions>\n</Profile>' },
        { path: `${S}/objects/Account/fields/Segment__c.field-meta.xml`, status: "A", content: '<?xml version="1.0" encoding="UTF-8"?>\n<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">\n    <fullName>Segment__c</fullName>\n    <label>Segmento</label>\n    <type>Picklist</type>\n</CustomField>' },
        { path: `${S}/lwc/customerCard/customerCard.js`, status: "A", content: "import { LightningElement, api } from 'lwc';\n\nexport default class CustomerCard extends LightningElement {\n    @api recordId;\n}" },
        { path: `${S}/lwc/customerCard/customerCard.js-meta.xml`, status: "A", content: '<?xml version="1.0" encoding="UTF-8"?>\n<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">\n    <apiVersion>62.0</apiVersion>\n    <isExposed>true</isExposed>\n</LightningComponentBundle>' },
        { path: `${S}/lwc/customerCard/__tests__/customerCard.test.js`, status: "A", on: false, content: "import { createElement } from 'lwc';\nimport CustomerCard from 'c/customerCard';\n\ndescribe('c-customer-card', () => {\n    it('renderiza', () => {\n        const el = createElement('c-customer-card', { is: CustomerCard });\n        document.body.appendChild(el);\n        expect(el).toBeTruthy();\n    });\n});" },
        { path: `${S}/flows/Case_Escalation.flow-meta.xml`, status: "M", content: '<?xml version="1.0" encoding="UTF-8"?>\n<Flow xmlns="http://soap.sforce.com/2006/04/metadata">\n    <apiVersion>61.0</apiVersion>\n    <label>Case Escalation</label>\n    <status>Active</status>\n</Flow>' },
        { path: `${S}/classes/OldAccountHelper.cls`, status: "D", content: "" },
        { path: `${S}/classes/OldAccountHelper.cls-meta.xml`, status: "D", content: "" },
        { path: "manifest/destructiveChanges.xml", status: "A", on: false, content: '<?xml version="1.0" encoding="UTF-8"?>\n<Package xmlns="http://soap.sforce.com/2006/04/metadata">\n    <types>\n        <members>OldAccountHelper</members>\n        <name>ApexClass</name>\n    </types>\n    <version>62.0</version>\n</Package>' },
        { path: "datapacks/DataRaptor/crm_ExtractAccount/crm_ExtractAccount_DataPack.json", status: "M", content: '{\n  "Name": "crm_ExtractAccount",\n  "%vlocity_namespace%__Type__c": "Extract",\n  "VlocityDataPackType": "SObject"\n}' },
      ],
    },
  ];

  let state, selected = 0;

  function load(id) {
    const sc = scenarios.find((s) => s.id === id);
    state = JSON.parse(JSON.stringify(sc));
    state.files.forEach((f) => { if (f.on === undefined) f.on = true; });
    selected = state.files.findIndex((f) => f.status !== "D");
    $$("#scenarios .chip").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.id === id)));
    $("#scenario-hint").textContent = sc.hint;
    $("#pr-title").value = state.title;
    $("#pr-body").value = state.body;
    $("#pr-add").value = state.additions;
    $("#pr-del").value = state.deletions;
    renderFiles(); renderEditor(); run();
  }

  function renderFiles() {
    const ul = $("#files");
    ul.innerHTML = "";
    state.files.forEach((f, i) => {
      const li = document.createElement("li");
      li.className = (i === selected ? "sel " : "") + (f.on ? "" : "off");
      const cut = f.path.lastIndexOf("/");
      li.innerHTML = `<input type="checkbox" id="file-${i}" ${f.on ? "checked" : ""} aria-label="Incluir ${esc(f.path)}"><span class="st ${f.status}" title="${{ A: "criado", M: "modificado", D: "removido" }[f.status]}">${f.status}</span><button type="button" class="fbtn"><span class="dir">${esc(f.path.slice(0, cut + 1))}</span>${esc(f.path.slice(cut + 1))}</button>`;
      $("input", li).addEventListener("change", (e) => { f.on = e.target.checked; li.classList.toggle("off", !f.on); run(); });
      $(".fbtn", li).addEventListener("click", () => { selected = i; renderFiles(); renderEditor(); });
      ul.appendChild(li);
    });
  }

  function renderEditor() {
    const f = state.files[selected];
    const ed = $("#editor");
    if (!f) { ed.value = ""; ed.disabled = true; return; }
    $("#editor-label").textContent = f.status === "D" ? "Arquivo removido (sem conteúdo)" : "Conteúdo de " + f.path.split("/").pop();
    ed.disabled = f.status === "D";
    ed.value = f.content;
  }

  $("#editor").addEventListener("input", (e) => { const f = state.files[selected]; if (f) { f.content = e.target.value; run(); } });
  $("#pr-title").addEventListener("input", (e) => { state.title = e.target.value; run(); });
  $("#pr-body").addEventListener("input", (e) => { state.body = e.target.value; run(); });
  $("#pr-add").addEventListener("input", (e) => { state.additions = +e.target.value || 0; run(); });
  $("#pr-del").addEventListener("input", (e) => { state.deletions = +e.target.value || 0; run(); });

  /* As mesmas regras do dangerfile, sobre um sistema de arquivos virtual */
  function runDanger(s) {
    const out = { fails: [], warns: [], msgs: [], md: [] };
    const fail = (m, f, l) => out.fails.push({ m, f, l });
    const warn = (m, f, l) => out.warns.push({ m, f, l });
    const message = (m, f, l) => out.msgs.push({ m, f, l });
    const markdown = (m) => out.md.push(m);
    const base = (p, ext) => { let b = p.split("/").pop(); if (ext && b.endsWith(ext)) b = b.slice(0, -ext.length); return b; };
    const dirname = (p) => p.slice(0, p.lastIndexOf("/"));

    const active = s.files.filter((f) => f.on);
    const created_files = active.filter((f) => f.status === "A").map((f) => f.path);
    const modified_files = active.filter((f) => f.status === "M").map((f) => f.path);
    const deleted_files = active.filter((f) => f.status === "D").map((f) => f.path);
    const touched = [...created_files, ...modified_files];
    const disk = {};
    Object.assign(disk, s.repo);
    active.forEach((f) => { if (f.status !== "D") disk[f.path] = f.content; });
    const exists = (p) => p in disk || Object.keys(disk).some((k) => k.startsWith(p + "/"));
    const read = (p) => disk[p] || "";
    const inSrc = (f) => f.startsWith(S + "/");
    const inDatapacks = (f) => f.startsWith("datapacks/");
    const looksLikeId = (x) => /^(?:0[0-9A-Za-z]{2}|a[0-9A-Za-z]{2})[0-9A-Za-z]{12}(?:[0-9A-Za-z]{3})?$/.test(x) && /\d/.test(x);
    const addedLines = (p) => read(p).split("\n").map((text, i) => ({ ln: i + 1, text }));

    // 1. PR
    if ((s.body || "").trim().length < 30) fail("Descreva o PR: o que muda, por quê e como testar.");
    if (!/^[A-Z][A-Z0-9]+-\d+\b/.test(s.title)) warn("Inclua o ID da história no título, ex.: `CRM-1234 Ajusta roteamento de casos`.");
    const size = s.additions + s.deletions;
    if (size > 800) warn(`PR com ${size} linhas alteradas. Considere dividir.`);

    // 2. Apex
    const isApex = (f) => inSrc(f) && f.endsWith(".cls");
    const isTestClass = (f) => /_?Tests?\.cls$/.test(f);
    created_files.filter(isApex).forEach((cls) => {
      if (!exists(cls + "-meta.xml")) fail(`Classe nova sem \`${base(cls)}-meta.xml\`.`, cls, 1);
    });
    touched.filter(isApex).filter((f) => !isTestClass(f)).forEach((cls) => {
      const name = base(cls, ".cls");
      const re = new RegExp(`/${name}_?Tests?\\.cls$`);
      if (!touched.some((f) => re.test(f))) warn(`\`${name}\` mudou, mas nenhum \`${name}Test.cls\` foi alterado.`, cls, 1);
    });
    touched.filter(isApex).forEach((cls) => {
      addedLines(cls).forEach(({ ln, text }) => {
        if (/System\.debug\s*\(/i.test(text)) warn("Remova `System.debug` antes do merge.", cls, ln);
        if (/without\s+sharing/i.test(text)) warn("`without sharing` ignora as regras de compartilhamento. Justifique no PR.", cls, ln);
        if (/SeeAllData\s*=\s*true/i.test(text)) fail("Testes não devem usar `SeeAllData=true`.", cls, ln);
        for (const m of text.matchAll(/'([0-9A-Za-z]{15}|[0-9A-Za-z]{18})'/g)) {
          if (looksLikeId(m[1])) fail(`ID fixo \`${m[1]}\`: use Custom Metadata ou consulta.`, cls, ln);
        }
      });
    });

    // 3. Metadados
    touched.filter((f) => inSrc(f) && f.endsWith("-meta.xml")).forEach((mf) => {
      const api = read(mf).match(/<apiVersion>([\d.]+)<\/apiVersion>/);
      if (api && parseFloat(api[1]) < 60) warn(`apiVersion ${api[1]} abaixo do mínimo (60.0).`, mf, 1);
    });
    const profiles = touched.filter((f) => f.startsWith(S + "/profiles/"));
    if (profiles.length) warn(`${profiles.length} profile(s) alterado(s). Prefira Permission Sets.`);
    created_files.filter((f) => /\/objects\/[^/]+\/fields\/[^/]+\.field-meta\.xml$/.test(f)).forEach((field) => {
      if (!/<description>[\s\S]+?<\/description>/.test(read(field))) warn("Campo novo sem `<description>`.", field, 1);
    });
    created_files.filter((f) => inSrc(f) && /\/lwc\/([^/]+)\/\1\.js$/.test(f)).forEach((js) => {
      const dir = dirname(js);
      if (!exists(dir + "/__tests__")) warn(`Componente LWC \`${base(dir)}\` sem testes Jest em \`__tests__/\`.`, js, 1);
    });
    const flows = touched.filter((f) => f.endsWith(".flow-meta.xml"));
    if (flows.length) message(`${flows.length} Flow(s) alterado(s): confirme a ativação da versão no destino.`);
    const removed = deleted_files.filter(inSrc);
    if (removed.length && !touched.includes("manifest/destructiveChanges.xml")) {
      fail(`${removed.length} arquivo(s) removido(s) sem \`manifest/destructiveChanges.xml\`. A exclusão não chega à org.`);
    }

    // 4. DataPacks
    const NS_LITERAL = /\b(vlocity_cmt|vlocity_ins|vlocity_ps)__/;
    const ORG_URL = /https:\/\/[\w.-]+\.(?:my\.salesforce|lightning\.force|my\.site)\.com/;
    const findIds = (node, trail = "") => {
      if (typeof node === "string") return looksLikeId(node) ? [`${trail} = ${node}`] : [];
      if (node && typeof node === "object") {
        return Object.entries(node).flatMap(([k, v]) => (k === "VlocityRecordSourceKey" ? [] : findIds(v, trail ? `${trail}.${k}` : k)));
      }
      return [];
    };
    touched.filter((f) => inDatapacks(f) && f.endsWith(".json")).forEach((file) => {
      const raw = read(file);
      let json;
      try { json = JSON.parse(raw); } catch (e) { fail(`JSON inválido: ${e.message}`, file, 1); return; }
      if (NS_LITERAL.test(raw)) warn("Namespace fixo no DataPack. Use `%vlocity_namespace%`.", file, 1);
      if (ORG_URL.test(raw)) warn("URL de uma org específica no DataPack.", file, 1);
      const ids = findIds(json);
      if (ids.length) fail(`ID(s) de registro fixos: \`${ids.slice(0, 3).join("`, `")}\``, file, 1);
    });
    const packDirs = new Set(touched.filter(inDatapacks).filter((f) => f.split("/").length >= 4).map((f) => f.split("/").slice(0, 3).join("/")));
    packDirs.forEach((dir) => {
      const [, type, name] = dir.split("/");
      const main = `${dir}/${name}_DataPack.json`;
      if (!exists(main)) { fail(`\`${dir}\` não tem \`${name}_DataPack.json\`. O DataPack fica incompleto no deploy.`); return; }
      if (["OmniScript", "IntegrationProcedure"].includes(type)) {
        try {
          const data = JSON.parse(read(main));
          if (data["%vlocity_namespace%__IsActive__c"] === false) warn(`\`${name}\` (${type}) será implantado inativo.`, main, 1);
        } catch (e) {}
      }
    });

    // 5. Resumo
    const srcCount = new Set([...touched, ...deleted_files].filter(inSrc)).size;
    const dpCount = packDirs.size;
    markdown(`### Resumo Salesforce\n| Área | Alterações |\n|---|---|\n| \`${S}\` | ${srcCount} arquivo(s) |\n| \`datapacks\` | ${dpCount} DataPack(s) |`);
    if (srcCount && dpCount) {
      markdown(`#### Ordem de deploy\n1. \`sf project deploy start --source-dir ${S}\` (metadados primeiro)\n2. \`vlocity packDeploy -job job.yaml\` (DataPacks dependem de objetos e campos)`);
    }
    return out;
  }

  const inline = (t) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>");
  function renderMd(md) {
    const lines = md.split("\n"); let html = "", i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^####\s/.test(l)) { html += `<h5>${inline(l.replace(/^#+\s/, ""))}</h5>`; i++; continue; }
      if (/^###\s/.test(l)) { html += `<h4>${inline(l.replace(/^#+\s/, ""))}</h4>`; i++; continue; }
      if (l.startsWith("|")) {
        const rows = []; while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
        const cells = (r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        html += '<div class="table-scroll"><table><thead><tr>' + cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join("") + "</tr></thead><tbody>" +
          rows.slice(2).map((r) => "<tr>" + cells(r).map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") + "</tbody></table></div>";
        continue;
      }
      if (/^\d+\.\s/.test(l)) {
        const items = []; while (i < lines.length && /^\d+\.\s/.test(lines[i])) items.push(lines[i++].replace(/^\d+\.\s/, ""));
        html += "<ol>" + items.map((it) => `<li>${inline(it)}</li>`).join("") + "</ol>"; continue;
      }
      if (l.trim()) html += `<p>${inline(l)}</p>`;
      i++;
    }
    return html;
  }

  function group(cls, title, items) {
    if (!items.length) return "";
    return `<div class="res-group ${cls}"><h4>${title} <span>(${items.length})</span></h4>` + items.map((it) =>
      `<div class="res-item"><div>${inline(it.m)}</div>${it.f ? `<div class="loc">${esc(it.f.replace(S + "/", ""))}${it.l ? ":" + it.l : ""} · comentário inline</div>` : ""}</div>`).join("") + "</div>";
  }

  function run() {
    const r = runDanger(state);
    const st = $("#status");
    st.innerHTML = r.fails.length
      ? `<span class="sev fail">check falhou</span>`
      : `<span class="sev ok">check passou</span>`;
    let html = "";
    if (!r.fails.length && !r.warns.length && !r.msgs.length) html += '<div class="all-good">Nenhum problema encontrado</div>';
    html += group("fail", "Fails", r.fails) + group("warn", "Warnings", r.warns) + group("msg", "Messages", r.msgs);
    html += r.md.map((m) => `<div class="md-out">${renderMd(m)}</div>`).join("");
    $("#output").innerHTML = html;
  }

  const sc = $("#scenarios");
  scenarios.forEach((s) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.dataset.id = s.id; b.textContent = s.label;
    b.setAttribute("aria-selected", "false");
    b.addEventListener("click", () => load(s.id));
    sc.appendChild(b);
  });
  load("apex");

  /* ---------- filtro da referência ---------- */
  const q = $("#api-q");
  const groups = $$(".api-group");
  function filterApi() {
    const term = q.value.trim().toLowerCase();
    let n = 0;
    groups.forEach((g) => {
      const groupHit = term && g.dataset.name.toLowerCase().includes(term);
      let vis = 0;
      $$("tbody tr", g).forEach((tr) => {
        const hit = !term || groupHit || tr.textContent.toLowerCase().includes(term);
        tr.hidden = !hit;
        if (hit) vis++;
      });
      g.hidden = vis === 0;
      n += vis;
    });
    $("#api-count").textContent = n + (n === 1 ? " item" : " itens");
    $("#api-empty").hidden = n > 0;
  }
  q.addEventListener("input", filterApi);
  filterApi();
})();
