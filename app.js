/**
 * Catálogo Essensi — Lógica Interactiva
 * Navegación por áreas (Inicio, Perfumería, Cosméticos, Marcas, Lista de Precios),
 * filtros inteligentes, fichas técnicas con galería y variantes, y cotizador de compra.
 */

(function () {
  "use strict";

  // Estado central de la aplicación
  const state = {
    area: "inicio", // inicio | perfumeria | cosmeticos | marcas | precios | marca-detalle | busqueda
    subFilter: "all",
    brandFilter: "all",
    secondaryFilter: "all", // familia olfativa o grupo cosmético
    priceRange: "all",
    sortBy: "featured",
    searchQuery: "",
    brandDirectoryArea: "all",
    tableArea: "all",
    tableBrand: "all",
    activeBrandId: null,
    modalProduct: null,
    modalVariantIndex: 0,
    bag: loadBag()
  };

  // Referencias al DOM
  const els = {
    areaTabs: document.querySelectorAll(".area-tab"),
    viewInicio: document.getElementById("view-inicio"),
    viewCatalog: document.getElementById("view-catalog"),
    viewMarcas: document.getElementById("view-marcas"),
    viewPrecios: document.getElementById("view-precios"),

    featuredGrid: document.getElementById("featured-grid"),
    catalogGrid: document.getElementById("catalog-grid"),
    catalogEmpty: document.getElementById("catalog-empty"),
    catalogKicker: document.getElementById("catalog-kicker"),
    catalogTitle: document.getElementById("catalog-title"),
    catalogSubtitle: document.getElementById("catalog-subtitle"),
    catalogHeader: document.getElementById("catalog-header"),
    categoryChips: document.getElementById("category-chips"),
    filterBrand: document.getElementById("filter-brand"),
    filterSecondary: document.getElementById("filter-secondary"),
    filterPrice: document.getElementById("filter-price"),
    sortSelect: document.getElementById("sort-select"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    resultsCount: document.getElementById("results-count"),

    activeBrandBanner: document.getElementById("active-brand-banner"),
    brandBannerOrigin: document.getElementById("brand-banner-origin"),
    brandBannerName: document.getElementById("brand-banner-name"),
    brandBannerDesc: document.getElementById("brand-banner-desc"),
    backToBrandsBtn: document.getElementById("back-to-brands-btn"),

    brandsGrid: document.getElementById("brands-grid"),
    brandAreaBtns: document.querySelectorAll("#brand-area-filter .filter-chip"),

    tableAreaBtns: document.querySelectorAll("#table-area-chips .filter-chip"),
    tableBrandFilter: document.getElementById("table-brand-filter"),
    priceTableBody: document.getElementById("price-table-body"),

    searchInput: document.getElementById("global-search"),
    searchClear: document.getElementById("search-clear"),

    // Modal
    modal: document.getElementById("product-modal"),
    modalClose: document.getElementById("modal-close-btn"),
    modalMainImg: document.getElementById("modal-main-img"),
    modalImgNote: document.getElementById("modal-img-note"),
    modalThumbs: document.getElementById("modal-thumbs"),
    modalBrand: document.getElementById("modal-brand"),
    modalTitle: document.getElementById("modal-product-title"),
    modalPresentation: document.getElementById("modal-presentation"),
    modalPrice: document.getElementById("modal-price"),
    modalVariants: document.getElementById("modal-variants"),
    modalVariantPills: document.getElementById("modal-variant-pills"),
    modalDesc: document.getElementById("modal-desc"),
    modalSpecsHeading: document.getElementById("modal-specs-heading"),
    modalSpecsRows: document.getElementById("modal-specs-rows"),
    modalAddBtn: document.getElementById("modal-add-btn"),
    modalBrandBtn: document.getElementById("modal-brand-btn"),

    // Bag Drawer
    openBagBtn: document.getElementById("open-bag-btn"),
    bagCount: document.getElementById("bag-count"),
    bagDrawer: document.getElementById("bag-drawer"),
    closeBagBtn: document.getElementById("close-bag-btn"),
    bagItemsContainer: document.getElementById("bag-items-container"),
    bagSubtotal: document.getElementById("bag-subtotal"),
    copyOrderBtn: document.getElementById("copy-order-btn"),
    clearBagBtn: document.getElementById("clear-bag-btn"),

    toast: document.getElementById("toast")
  };

  // ---------- UTILIDADES ----------
  function loadBag() {
    try {
      const saved = localStorage.getItem("essensi_catalog_bag_v1");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  function saveBag() {
    try {
      localStorage.setItem("essensi_catalog_bag_v1", JSON.stringify(state.bag));
    } catch {
      // ignore storage errors in restricted environments
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2600);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(n) {
    return "$" + Number(n).toLocaleString("en-US");
  }

  function getAreaLabel(product) {
    if (product.area === "perfumeria") return "Perfumería";
    return product.cosmeticGroup === "maquillaje" ? "Maquillaje" : "Tratamiento";
  }

  // ---------- ESTADÍSTICAS INICIALES ----------
  function initStatsAndDropdowns() {
    const perfCount = ESSENSI_PRODUCTS.filter(p => p.area === "perfumeria").length;
    const cosmCount = ESSENSI_PRODUCTS.filter(p => p.area === "cosmeticos").length;
    document.getElementById("stat-total").textContent = ESSENSI_PRODUCTS.length;
    document.getElementById("stat-perfumes").textContent = perfCount;
    document.getElementById("stat-cosmetics").textContent = cosmCount;
    document.getElementById("stat-brands").textContent = ESSENSI_BRANDS.length;

    // Llenar selector de marca en la tabla de precios
    ESSENSI_BRANDS.slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach(b => {
        const opt = document.createElement("option");
        opt.value = b.id;
        opt.textContent = b.name;
        els.tableBrandFilter.appendChild(opt);
      });
  }

  // ---------- RENDER DE TARJETA DE PRODUCTO ----------
  function createProductCardHTML(p) {
    const metaTags = [];
    if (p.area === "perfumeria") {
      if (p.family) metaTags.push(p.family);
      if (p.gender) metaTags.push(p.gender);
      if (p.occasion) metaTags.push(p.occasion);
    } else {
      if (p.category) metaTags.push(p.category);
      if (p.line) metaTags.push(p.line);
    }

    const inBag = state.bag.some(item => item.productId === p.id);

    return `
      <article class="product-card" data-product-id="${p.id}">
        <div class="card-media" data-open-modal="${p.id}">
          <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.brand + " " + p.name)}" loading="lazy">
          <div class="card-badges">
            ${p.badge ? `<span class="badge-pill">${escapeHtml(p.badge)}</span>` : "<span></span>"}
            <span class="badge-area">${escapeHtml(getAreaLabel(p))}</span>
          </div>
        </div>
        <div class="card-body">
          <div class="card-brand">${escapeHtml(p.brand)}</div>
          <h3 class="card-title" data-open-modal="${p.id}">${escapeHtml(p.name)}</h3>
          <div class="card-presentation">${escapeHtml(p.presentation)}</div>
          <div class="card-meta-tags">
            ${metaTags.slice(0, 3).map(t => `<span class="meta-tag">${escapeHtml(t)}</span>`).join("")}
          </div>
          <p class="card-excerpt">${escapeHtml(p.description)}</p>
          <div class="card-footer">
            <div class="price-block">
              <small>Precio Ref. USD</small>
              <span class="price-value">${escapeHtml(p.priceDisplay)}</span>
            </div>
            <div class="card-actions">
              <button type="button" class="btn-card-detail" data-open-modal="${p.id}">Ficha</button>
              <button type="button" class="btn-card-add ${inBag ? "added" : ""}" data-quick-add="${p.id}">
                ${inBag ? "✓ En lista" : "+ Elegir"}
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  // ---------- RENDER VISTA INICIO ----------
  function renderFeatured() {
    const featured = ESSENSI_PRODUCTS.filter(p => p.featured).slice(0, 8);
    els.featuredGrid.innerHTML = featured.map(createProductCardHTML).join("");
  }

  // ---------- NAVEGACIÓN ENTRE ÁREAS ----------
  function switchArea(targetArea, options = {}) {
    state.area = targetArea;
    state.subFilter = options.subFilter || "all";
    state.brandFilter = options.brandFilter || "all";
    state.secondaryFilter = options.secondaryFilter || "all";
    state.priceRange = options.priceRange || "all";
    state.activeBrandId = options.activeBrandId || null;

    if (targetArea !== "busqueda") {
      state.searchQuery = "";
      els.searchInput.value = "";
      els.searchClear.classList.remove("visible");
    }

    // Actualizar pestañas activas
    els.areaTabs.forEach(tab => {
      const isMatch =
        tab.dataset.area === targetArea ||
        (targetArea === "marca-detalle" && tab.dataset.area === "marcas");
      tab.classList.toggle("active", isMatch);
    });

    // Mostrar solo la sección activa
    els.viewInicio.classList.toggle("hidden", targetArea !== "inicio");
    els.viewCatalog.classList.toggle(
      "hidden",
      !["perfumeria", "cosmeticos", "marca-detalle", "busqueda"].includes(targetArea)
    );
    els.viewMarcas.classList.toggle("hidden", targetArea !== "marcas");
    els.viewPrecios.classList.toggle("hidden", targetArea !== "precios");

    if (targetArea === "inicio") {
      renderFeatured();
    } else if (targetArea === "marcas") {
      renderBrandsDirectory();
    } else if (targetArea === "precios") {
      renderPriceTable();
    } else {
      configureCatalogControls();
      renderCatalogGrid();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------- CONFIGURAR CONTROLES SEGÚN ÁREA ----------
  function configureCatalogControls() {
    const area = state.area;
    let chips = [];
    let brandSource = ESSENSI_BRANDS;

    els.activeBrandBanner.classList.add("hidden");
    els.catalogHeader.classList.remove("hidden");
    els.filterBrand.classList.remove("hidden");
    els.filterSecondary.classList.add("hidden");

    if (area === "perfumeria") {
      els.catalogKicker.textContent = "Área de Perfumería";
      els.catalogTitle.textContent = "Alta Perfumería & Fragancias Selectas";
      els.catalogSubtitle.textContent = "28 fragancias emblemáticas con pirámide olfativa, género, ocasión ideal y precios referenciales en USD.";
      chips = [
        { id: "all", label: "Todas las Fragancias" },
        { id: "Alta Perfumería Nicho", label: "Private Blend & Nicho" },
        { id: "Colonias & Elixires", label: "Colonias & Elixires" },
        { id: "Alta Perfumería", label: "Eau de Parfum" },
        { id: "Fragancias Clásicas & Modernas", label: "Clásicas & Urbanas" }
      ];
      brandSource = ESSENSI_BRANDS.filter(b => b.areas.includes("perfumeria"));

      // Filtro secundario por Género
      els.filterSecondary.classList.remove("hidden");
      els.filterSecondary.innerHTML = `
        <option value="all">Todos los géneros</option>
        <option value="Unisex">Unisex</option>
        <option value="Femenino">Femenino</option>
        <option value="Masculino">Masculino</option>
      `;
      els.filterSecondary.value = state.secondaryFilter;

    } else if (area === "cosmeticos") {
      els.catalogKicker.textContent = "Área de Cosméticos";
      els.catalogTitle.textContent = "Tratamiento Facial, Cofres & Maquillaje Profesional";
      els.catalogSubtitle.textContent = "52 fórmulas de alta cosmética dermatológica, ciencia marina La Mer, cofres de lujo y maquillaje profesional.";
      chips = [
        { id: "all", label: "Todo Cosméticos" },
        { id: "group:tratamiento", label: "Tratamiento Facial" },
        { id: "group:maquillaje", label: "Maquillaje Profesional" },
        { id: "Cofres & Sets de Lujo", label: "Cofres de Lujo" },
        { id: "Sérums & Elixires", label: "Sérums & Elixires" },
        { id: "Cremas & Emulsiones", label: "Cremas & Emulsiones" },
        { id: "Contorno de Ojos", label: "Contorno de Ojos" },
        { id: "Bases & Rostro", label: "Bases & Rostro" },
        { id: "Ojos & Paletas", label: "Ojos & Paletas" },
        { id: "Iluminadores & Rubores", label: "Iluminadores & Rubores" },
        { id: "Labiales & Bálsamos", label: "Labiales & Bálsamos" }
      ];
      brandSource = ESSENSI_BRANDS.filter(b => b.areas.includes("cosmeticos"));

    } else if (area === "marca-detalle") {
      const brand = ESSENSI_BRANDS.find(b => b.id === state.activeBrandId);
      if (brand) {
        els.activeBrandBanner.classList.remove("hidden");
        els.catalogHeader.classList.add("hidden");
        els.brandBannerOrigin.textContent = `${brand.origin} · ${brand.tier}`;
        els.brandBannerName.textContent = brand.name;
        els.brandBannerDesc.textContent = brand.description;
      }
      els.filterBrand.classList.add("hidden");

      const brandProds = ESSENSI_PRODUCTS.filter(p => p.brandId === state.activeBrandId);
      const hasPerf = brandProds.some(p => p.area === "perfumeria");
      const hasTrat = brandProds.some(p => p.cosmeticGroup === "tratamiento");
      const hasMaq = brandProds.some(p => p.cosmeticGroup === "maquillaje");

      chips = [{ id: "all", label: `Toda la colección (${brandProds.length})` }];
      if (hasPerf) chips.push({ id: "area:perfumeria", label: "Perfumería" });
      if (hasTrat) chips.push({ id: "group:tratamiento", label: "Tratamiento Facial" });
      if (hasMaq) chips.push({ id: "group:maquillaje", label: "Maquillaje" });

    } else if (area === "busqueda") {
      els.catalogKicker.textContent = "Resultados de Búsqueda";
      els.catalogTitle.textContent = `Resultados para “${state.searchQuery}”`;
      els.catalogSubtitle.textContent = "Coincidencias por nombre de producto, marca, notas olfativas, activos o categoría.";
      chips = [
        { id: "all", label: "Todas las áreas" },
        { id: "area:perfumeria", label: "Perfumería" },
        { id: "group:tratamiento", label: "Tratamiento Facial" },
        { id: "group:maquillaje", label: "Maquillaje" }
      ];
    }

    // Render chips
    els.categoryChips.innerHTML = chips
      .map(c => `<button type="button" class="filter-chip ${state.subFilter === c.id ? "active" : ""}" data-sub-filter="${c.id}">${escapeHtml(c.label)}</button>`)
      .join("");

    // Render selector de marcas
    els.filterBrand.innerHTML = `<option value="all">Todas las marcas</option>` +
      brandSource
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(b => `<option value="${b.id}">${escapeHtml(b.name)}</option>`)
        .join("");
    els.filterBrand.value = state.brandFilter;
    els.filterPrice.value = state.priceRange;
    els.sortSelect.value = state.sortBy;
  }

  // ---------- FILTRAR Y RENDERIZAR GRILLA PRINCIPAL ----------
  function getFilteredProducts() {
    let list = ESSENSI_PRODUCTS.slice();

    if (state.area === "perfumeria") {
      list = list.filter(p => p.area === "perfumeria");
    } else if (state.area === "cosmeticos") {
      list = list.filter(p => p.area === "cosmeticos");
    } else if (state.area === "marca-detalle" && state.activeBrandId) {
      list = list.filter(p => p.brandId === state.activeBrandId);
    }

    if (state.searchQuery.trim()) {
      const q = state.searchQuery.trim().toLowerCase();
      list = list.filter(p => {
        const hay = [
          p.name, p.brand, p.line, p.category, p.presentation,
          p.description, p.family, p.gender, p.occasion,
          p.notesTop, p.notesHeart, p.notesBase, p.keyActive, p.skinType, p.badge
        ].filter(Boolean).join(" ").toLowerCase();
        return hay.includes(q);
      });
    }

    if (state.subFilter !== "all") {
      if (state.subFilter.startsWith("group:")) {
        const g = state.subFilter.split(":")[1];
        list = list.filter(p => p.cosmeticGroup === g);
      } else if (state.subFilter.startsWith("area:")) {
        const a = state.subFilter.split(":")[1];
        list = list.filter(p => p.area === a);
      } else {
        list = list.filter(p => p.category === state.subFilter);
      }
    }

    if (state.area !== "marca-detalle" && state.brandFilter !== "all") {
      list = list.filter(p => p.brandId === state.brandFilter);
    }

    if (state.area === "perfumeria" && state.secondaryFilter !== "all") {
      list = list.filter(p => p.gender === state.secondaryFilter);
    }

    if (state.priceRange !== "all") {
      const [minP, maxP] = state.priceRange.split("-").map(Number);
      list = list.filter(p => p.priceMin >= minP && p.priceMin <= maxP);
    }

    // Ordenamiento
    if (state.sortBy === "featured") {
      list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    } else if (state.sortBy === "price-asc") {
      list.sort((a, b) => a.priceMin - b.priceMin);
    } else if (state.sortBy === "price-desc") {
      list.sort((a, b) => b.priceMax - a.priceMax);
    } else if (state.sortBy === "brand-asc") {
      list.sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
    } else if (state.sortBy === "name-asc") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }

  function renderCatalogGrid() {
    const items = getFilteredProducts();
    els.resultsCount.textContent = items.length;

    const hasActiveFilters =
      state.subFilter !== "all" ||
      state.brandFilter !== "all" ||
      state.secondaryFilter !== "all" ||
      state.priceRange !== "all";
    els.resetFiltersBtn.classList.toggle("hidden", !hasActiveFilters);

    if (items.length === 0) {
      els.catalogGrid.innerHTML = "";
      els.catalogEmpty.classList.remove("hidden");
    } else {
      els.catalogEmpty.classList.add("hidden");
      els.catalogGrid.innerHTML = items.map(createProductCardHTML).join("");
    }
  }

  // ---------- RENDER DIRECTORIO DE MARCAS ----------
  function renderBrandsDirectory() {
    let brands = ESSENSI_BRANDS.slice();
    if (state.brandDirectoryArea !== "all") {
      brands = brands.filter(b => b.areas.includes(state.brandDirectoryArea));
    }

    els.brandsGrid.innerHTML = brands
      .map(b => {
        const count = ESSENSI_PRODUCTS.filter(p => p.brandId === b.id).length;
        const minPrice = Math.min(...ESSENSI_PRODUCTS.filter(p => p.brandId === b.id).map(p => p.priceMin));
        return `
          <article class="brand-card" data-open-brand="${b.id}">
            <div class="brand-card-cover">
              <img src="${escapeHtml(b.heroImg)}" alt="${escapeHtml(b.name)}" loading="lazy">
              <div class="brand-card-head">
                <h3>${escapeHtml(b.name)}</h3>
                <span class="brand-count-pill">${count} ${count === 1 ? "producto" : "productos"}</span>
              </div>
            </div>
            <div class="brand-card-body">
              <div class="brand-origin">${escapeHtml(b.origin)} · ${escapeHtml(b.tier)}</div>
              <p>${escapeHtml(b.description)}</p>
              <div class="brand-card-foot">
                <span>Desde ${formatMoney(minPrice)} USD</span>
                <span style="color:var(--gold-dark);">Explorar colección →</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ---------- RENDER TABLA MAESTRA DE PRECIOS ----------
  function renderPriceTable() {
    let list = ESSENSI_PRODUCTS.slice();

    if (state.tableArea === "perfumeria") {
      list = list.filter(p => p.area === "perfumeria");
    } else if (state.tableArea === "tratamiento") {
      list = list.filter(p => p.cosmeticGroup === "tratamiento");
    } else if (state.tableArea === "maquillaje") {
      list = list.filter(p => p.cosmeticGroup === "maquillaje");
    }

    if (state.tableBrand !== "all") {
      list = list.filter(p => p.brandId === state.tableBrand);
    }

    list.sort((a, b) => a.brand.localeCompare(b.brand) || b.priceMax - a.priceMax);

    els.priceTableBody.innerHTML = list
      .map(p => {
        const inBag = state.bag.some(item => item.productId === p.id);
        return `
          <tr>
            <td>
              <div class="td-product-cell">
                <img class="td-thumb" src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}" loading="lazy">
                <div>
                  <strong style="cursor:pointer;" data-open-modal="${p.id}">${escapeHtml(p.name)}</strong>
                  ${p.badge ? `<div style="font-size:0.74rem;color:var(--gold-dark);">${escapeHtml(p.badge)}</div>` : ""}
                </div>
              </div>
            </td>
            <td>${escapeHtml(p.brand)}</td>
            <td>${escapeHtml(getAreaLabel(p))} · ${escapeHtml(p.category)}</td>
            <td>${escapeHtml(p.presentation)}</td>
            <td class="td-price">${escapeHtml(p.priceDisplay)}</td>
            <td>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn-card-detail" data-open-modal="${p.id}">Ver</button>
                <button type="button" class="btn-card-add ${inBag ? "added" : ""}" data-quick-add="${p.id}">
                  ${inBag ? "✓" : "+"}
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  // ---------- MODAL DE FICHA TÉCNICA ----------
  function openProductModal(productId) {
    const p = ESSENSI_PRODUCTS.find(item => item.id === productId);
    if (!p) return;

    state.modalProduct = p;
    state.modalVariantIndex = 0;

    els.modalMainImg.src = p.img;
    els.modalMainImg.alt = `${p.brand} ${p.name}`;

    if (p.imageNote) {
      els.modalImgNote.textContent = p.imageNote;
      els.modalImgNote.classList.remove("hidden");
    } else {
      els.modalImgNote.classList.add("hidden");
    }

    // Galería de miniaturas si hay más de una imagen
    if (p.gallery && p.gallery.length > 1) {
      els.modalThumbs.classList.remove("hidden");
      els.modalThumbs.innerHTML = p.gallery
        .map((src, i) => `
          <button type="button" class="modal-thumb ${i === 0 ? "active" : ""}" data-thumb-src="${escapeHtml(src)}">
            <img src="${escapeHtml(src)}" alt="Vista ${i + 1}">
          </button>
        `)
        .join("");
    } else {
      els.modalThumbs.classList.add("hidden");
      els.modalThumbs.innerHTML = "";
    }

    els.modalBrand.textContent = `${p.brand} · ${p.line || p.category}`;
    els.modalTitle.textContent = p.name;
    els.modalPresentation.textContent = p.presentation;
    els.modalDesc.textContent = p.description;

    // Variantes de presentación (ej. 30 ml / 60 ml)
    if (p.variants && p.variants.length > 0) {
      els.modalVariants.classList.remove("hidden");
      els.modalPrice.textContent = p.variants[0].display;
      els.modalVariantPills.innerHTML = p.variants
        .map((v, i) => `
          <button type="button" class="variant-pill ${i === 0 ? "active" : ""}" data-variant-index="${i}">
            ${escapeHtml(v.label)} · ${escapeHtml(v.display)}
          </button>
        `)
        .join("");
    } else {
      els.modalVariants.classList.add("hidden");
      els.modalPrice.textContent = p.priceDisplay;
    }

    // Ficha técnica dinámica según área
    const rows = [];
    if (p.area === "perfumeria") {
      els.modalSpecsHeading.textContent = "Pirámide & Perfil Olfativo";
      rows.push(["Familia Olfativa", p.family]);
      rows.push(["Género", p.gender]);
      rows.push(["Ocasión Ideal", p.occasion]);
      if (p.notesTop) rows.push(["Notas de Salida", p.notesTop]);
      if (p.notesHeart) rows.push(["Notas de Corazón", p.notesHeart]);
      if (p.notesBase) rows.push(["Notas de Fondo", p.notesBase]);
    } else {
      els.modalSpecsHeading.textContent = "Especificaciones & Beneficios";
      rows.push(["Categoría", `${getAreaLabel(p)} · ${p.category}`]);
      rows.push(["Presentación", p.presentation]);
      if (p.keyActive) rows.push(["Activo / Fórmula", p.keyActive]);
      if (p.skinType) rows.push(["Indicación / Acabado", p.skinType]);
    }

    els.modalSpecsRows.innerHTML = rows
      .filter(([, val]) => Boolean(val))
      .map(([k, v]) => `
        <div class="spec-row">
          <span class="spec-key">${escapeHtml(k)}</span>
          <span class="spec-val">${escapeHtml(v)}</span>
        </div>
      `)
      .join("");

    els.modalBrandBtn.dataset.openBrand = p.brandId;
    els.modal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeProductModal() {
    els.modal.classList.remove("open");
    document.body.style.overflow = "";
    state.modalProduct = null;
  }

  // ---------- MI SELECCIÓN / COTIZADOR ----------
  function addToBag(productId, variantIdx = 0) {
    const p = ESSENSI_PRODUCTS.find(item => item.id === productId);
    if (!p) return;

    const variant = p.variants && p.variants[variantIdx] ? p.variants[variantIdx] : null;
    const key = variant ? `${p.id}::${variant.label}` : p.id;
    const existing = state.bag.find(i => i.key === key);

    if (existing) {
      existing.qty += 1;
    } else {
      state.bag.push({
        key,
        productId: p.id,
        name: p.name,
        brand: p.brand,
        img: p.img,
        presentation: variant ? `${p.subCategory || p.category} · ${variant.label}` : p.presentation,
        priceMin: variant ? variant.priceMin : p.priceMin,
        priceMax: variant ? variant.priceMax : p.priceMax,
        priceDisplay: variant ? variant.display : p.priceDisplay,
        qty: 1
      });
    }

    saveBag();
    updateBagUI();
    refreshActiveCardsState();
    showToast(`Agregado: ${p.brand} — ${p.name}`);
  }

  function updateBagQty(key, delta) {
    const idx = state.bag.findIndex(i => i.key === key);
    if (idx === -1) return;
    state.bag[idx].qty += delta;
    if (state.bag[idx].qty <= 0) {
      state.bag.splice(idx, 1);
    }
    saveBag();
    updateBagUI();
    refreshActiveCardsState();
  }

  function removeBagItem(key) {
    state.bag = state.bag.filter(i => i.key !== key);
    saveBag();
    updateBagUI();
    refreshActiveCardsState();
  }

  function updateBagUI() {
    const totalCount = state.bag.reduce((sum, i) => sum + i.qty, 0);
    els.bagCount.textContent = totalCount;

    if (state.bag.length === 0) {
      els.bagItemsContainer.innerHTML = `
        <div class="bag-empty">
          <strong>Tu selección está vacía</strong>
          <p>Explora Perfumería o Cosméticos y presiona <em>+ Elegir</em> para armar tu lista de cotización en USD.</p>
        </div>
      `;
      els.bagSubtotal.textContent = "$0 USD";
      return;
    }

    let minSum = 0;
    let maxSum = 0;

    els.bagItemsContainer.innerHTML = state.bag
      .map(item => {
        minSum += item.priceMin * item.qty;
        maxSum += item.priceMax * item.qty;
        const lineTotal = item.priceMin === item.priceMax
          ? formatMoney(item.priceMin * item.qty)
          : `${formatMoney(item.priceMin * item.qty)} – ${formatMoney(item.priceMax * item.qty)}`;

        return `
          <div class="bag-item">
            <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.name)}">
            <div>
              <div class="bag-item-title">${escapeHtml(item.brand)} · ${escapeHtml(item.name)}</div>
              <div class="bag-item-meta">${escapeHtml(item.presentation)}</div>
              <div class="qty-control">
                <button type="button" class="qty-btn" data-qty-dec="${escapeHtml(item.key)}">−</button>
                <span class="qty-num">${item.qty}</span>
                <button type="button" class="qty-btn" data-qty-inc="${escapeHtml(item.key)}">+</button>
              </div>
            </div>
            <div class="bag-item-right">
              <div class="bag-item-price">${lineTotal}</div>
              <button type="button" class="bag-remove" data-bag-remove="${escapeHtml(item.key)}">Quitar</button>
            </div>
          </div>
        `;
      })
      .join("");

    els.bagSubtotal.textContent = minSum === maxSum
      ? `${formatMoney(minSum)} USD`
      : `${formatMoney(minSum)} – ${formatMoney(maxSum)} USD`;
  }

  function refreshActiveCardsState() {
    if (state.area === "inicio") renderFeatured();
    else if (state.area === "precios") renderPriceTable();
    else if (["perfumeria", "cosmeticos", "marca-detalle", "busqueda"].includes(state.area)) {
      renderCatalogGrid();
    }
  }

  function copyOrderSummary() {
    if (state.bag.length === 0) {
      showToast("Agrega al menos un producto para copiar tu resumen.");
      return;
    }

    const lines = [
      "SOLICITUD DE COTIZACIÓN — CATÁLOGO ESSENSI",
      "------------------------------------------"
    ];
    let minSum = 0;
    let maxSum = 0;

    state.bag.forEach((item, idx) => {
      minSum += item.priceMin * item.qty;
      maxSum += item.priceMax * item.qty;
      lines.push(`${idx + 1}. ${item.brand} — ${item.name} (${item.presentation}) x${item.qty} | Ref: ${item.priceDisplay} USD`);
    });

    const totalText = minSum === maxSum
      ? `${formatMoney(minSum)} USD`
      : `${formatMoney(minSum)} – ${formatMoney(maxSum)} USD`;

    lines.push("------------------------------------------");
    lines.push(`Estimado referencial total: ${totalText}`);

    const text = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast("Resumen de pedido copiado al portapapeles");
      }).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showToast("Resumen de pedido copiado al portapapeles");
  }

  // ---------- EVENTOS ----------
  function bindEvents() {
    // Pestañas del header
    els.areaTabs.forEach(tab => {
      tab.addEventListener("click", () => switchArea(tab.dataset.area));
    });

    document.getElementById("brand-home-link").addEventListener("click", e => {
      e.preventDefault();
      switchArea("inicio");
    });

    // Delegación global de clics
    document.addEventListener("click", e => {
      const jumpArea = e.target.closest("[data-jump-area]");
      if (jumpArea) {
        switchArea(jumpArea.dataset.jumpArea);
        return;
      }

      const jumpCosmetic = e.target.closest("[data-jump-cosmetic]");
      if (jumpCosmetic) {
        switchArea("cosmeticos", { subFilter: "group:" + jumpCosmetic.dataset.jumpCosmetic });
        return;
      }

      const openBrand = e.target.closest("[data-open-brand]");
      if (openBrand) {
        closeProductModal();
        switchArea("marca-detalle", { activeBrandId: openBrand.dataset.openBrand });
        return;
      }

      const quickAdd = e.target.closest("[data-quick-add]");
      if (quickAdd) {
        e.stopPropagation();
        addToBag(quickAdd.dataset.quickAdd, 0);
        return;
      }

      const openModal = e.target.closest("[data-open-modal]");
      if (openModal) {
        openProductModal(openModal.dataset.openModal);
        return;
      }

      const subChip = e.target.closest("[data-sub-filter]");
      if (subChip) {
        state.subFilter = subChip.dataset.subFilter;
        els.categoryChips.querySelectorAll(".filter-chip").forEach(c => {
          c.classList.toggle("active", c.dataset.subFilter === state.subFilter);
        });
        renderCatalogGrid();
        return;
      }

      const thumbBtn = e.target.closest("[data-thumb-src]");
      if (thumbBtn) {
        els.modalMainImg.src = thumbBtn.dataset.thumbSrc;
        els.modalThumbs.querySelectorAll(".modal-thumb").forEach(t => t.classList.remove("active"));
        thumbBtn.classList.add("active");
        return;
      }

      const varBtn = e.target.closest("[data-variant-index]");
      if (varBtn && state.modalProduct) {
        const idx = Number(varBtn.dataset.variantIndex);
        state.modalVariantIndex = idx;
        els.modalPrice.textContent = state.modalProduct.variants[idx].display;
        els.modalVariantPills.querySelectorAll(".variant-pill").forEach((b, i) => {
          b.classList.toggle("active", i === idx);
        });
        return;
      }

      const qtyDec = e.target.closest("[data-qty-dec]");
      if (qtyDec) {
        updateBagQty(qtyDec.dataset.qtyDec, -1);
        return;
      }

      const qtyInc = e.target.closest("[data-qty-inc]");
      if (qtyInc) {
        updateBagQty(qtyInc.dataset.qtyInc, 1);
        return;
      }

      const bagRemove = e.target.closest("[data-bag-remove]");
      if (bagRemove) {
        removeBagItem(bagRemove.dataset.bagRemove);
      }
    });

    // Filtros desplegables del catálogo
    els.filterBrand.addEventListener("change", () => {
      state.brandFilter = els.filterBrand.value;
      renderCatalogGrid();
    });

    els.filterSecondary.addEventListener("change", () => {
      state.secondaryFilter = els.filterSecondary.value;
      renderCatalogGrid();
    });

    els.filterPrice.addEventListener("change", () => {
      state.priceRange = els.filterPrice.value;
      renderCatalogGrid();
    });

    els.sortSelect.addEventListener("change", () => {
      state.sortBy = els.sortSelect.value;
      renderCatalogGrid();
    });

    const resetCatalogFilters = () => {
      state.subFilter = "all";
      state.brandFilter = "all";
      state.secondaryFilter = "all";
      state.priceRange = "all";
      configureCatalogControls();
      renderCatalogGrid();
    };
    els.resetFiltersBtn.addEventListener("click", resetCatalogFilters);
    els.emptyResetBtn.addEventListener("click", resetCatalogFilters);

    els.backToBrandsBtn.addEventListener("click", () => switchArea("marcas"));

    // Filtros en Directorio de Marcas
    els.brandAreaBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        state.brandDirectoryArea = btn.dataset.brandArea;
        els.brandAreaBtns.forEach(b => b.classList.toggle("active", b === btn));
        renderBrandsDirectory();
      });
    });

    // Filtros en Tabla de Precios
    els.tableAreaBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        state.tableArea = btn.dataset.tableArea;
        els.tableAreaBtns.forEach(b => b.classList.toggle("active", b === btn));
        renderPriceTable();
      });
    });

    els.tableBrandFilter.addEventListener("change", () => {
      state.tableBrand = els.tableBrandFilter.value;
      renderPriceTable();
    });

    // Buscador global en vivo
    els.searchInput.addEventListener("input", () => {
      const val = els.searchInput.value;
      state.searchQuery = val;
      els.searchClear.classList.toggle("visible", val.length > 0);
      if (val.trim().length > 0) {
        if (state.area !== "busqueda") {
          state.area = "busqueda";
          state.subFilter = "all";
          state.brandFilter = "all";
          state.priceRange = "all";
          els.areaTabs.forEach(t => t.classList.remove("active"));
          els.viewInicio.classList.add("hidden");
          els.viewMarcas.classList.add("hidden");
          els.viewPrecios.classList.add("hidden");
          els.viewCatalog.classList.remove("hidden");
          configureCatalogControls();
        } else {
          els.catalogTitle.textContent = `Resultados para “${val}”`;
        }
        renderCatalogGrid();
      } else {
        switchArea("inicio");
      }
    });

    els.searchClear.addEventListener("click", () => {
      els.searchInput.value = "";
      state.searchQuery = "";
      els.searchClear.classList.remove("visible");
      switchArea("inicio");
    });

    // Modal cierre y acción
    els.modalClose.addEventListener("click", closeProductModal);
    els.modal.addEventListener("click", e => {
      if (e.target === els.modal) closeProductModal();
    });
    els.modalAddBtn.addEventListener("click", () => {
      if (state.modalProduct) {
        addToBag(state.modalProduct.id, state.modalVariantIndex);
      }
    });

    // Drawer Mi Selección
    els.openBagBtn.addEventListener("click", () => {
      els.bagDrawer.classList.add("open");
      document.body.style.overflow = "hidden";
    });
    const closeBag = () => {
      els.bagDrawer.classList.remove("open");
      document.body.style.overflow = "";
    };
    els.closeBagBtn.addEventListener("click", closeBag);
    els.bagDrawer.addEventListener("click", e => {
      if (e.target === els.bagDrawer) closeBag();
    });
    els.copyOrderBtn.addEventListener("click", copyOrderSummary);
    els.clearBagBtn.addEventListener("click", () => {
      state.bag = [];
      saveBag();
      updateBagUI();
      refreshActiveCardsState();
      showToast("Selección vaciada");
    });

    // Tecla Escape
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        closeProductModal();
        closeBag();
      }
    });
  }

  // ---------- ARRANQUE ----------
  initStatsAndDropdowns();
  renderFeatured();
  updateBagUI();
  bindEvents();
})();
