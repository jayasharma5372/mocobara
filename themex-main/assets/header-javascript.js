document.addEventListener('DOMContentLoaded', () => {
  const DESKTOP_BP = 1024;

  // ---------------------------------------------------------------------------
  // 1. Mobile Horizontal Header & Drawer (< 1024px)
  // ---------------------------------------------------------------------------
  const trigger = document.getElementById('mobile-menu-trigger');
  const drawer = document.getElementById('mobile-menu-drawer');
  const mobileHeader = document.getElementById('mobile-header');
  const mainHeader = document.getElementById('main-header');
  const headerGroup = mainHeader?.closest('.shopify-section-group-header-group');
  const isStickyEnabled = mainHeader?.dataset.wlStickyHeader !== 'false';

  if (!isStickyEnabled && headerGroup) {
    headerGroup.style.position = 'static';
  }

  let isMobileOpen = false;

  const openMobileMenu = () => {
    if (!drawer || !trigger) return;
    const panel = drawer.querySelector('.mobile-menu-panel');
    const backdrop = drawer.querySelector('.mobile-menu-backdrop');
    isMobileOpen = true;
    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
    trigger.setAttribute('aria-expanded', 'true');
    document.body.classList.add('overflow-hidden');
    mobileHeader?.classList.add('menu-open');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        backdrop?.classList.remove('opacity-0');
        backdrop?.classList.add('opacity-100');
        panel?.classList.remove('-translate-x-full');
        panel?.classList.add('translate-x-0');
      });
    });
  };

  const closeMobileMenu = () => {
    if (!drawer || !trigger) return;
    const panel = drawer.querySelector('.mobile-menu-panel');
    const backdrop = drawer.querySelector('.mobile-menu-backdrop');
    isMobileOpen = false;
    trigger.setAttribute('aria-expanded', 'false');
    mobileHeader?.classList.remove('menu-open');
    backdrop?.classList.remove('opacity-100');
    backdrop?.classList.add('opacity-0');
    panel?.classList.remove('translate-x-0');
    panel?.classList.add('-translate-x-full');

    setTimeout(() => {
      drawer.classList.add('hidden');
      drawer.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('overflow-hidden');
    }, 300);
  };

  trigger?.addEventListener('click', () => {
    if (isMobileOpen) closeMobileMenu();
    else openMobileMenu();
  });

  drawer?.addEventListener('click', (e) => {
    if (e.target.closest('[data-mobile-menu-close]')) {
      closeMobileMenu();
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Desktop Vertical Sidebar Navigation & Mega Menu (>= 1024px)
  // ---------------------------------------------------------------------------
  const desktopNav = document.querySelector('[data-wl-desktop-nav]');
  const navRail = desktopNav?.querySelector('[data-wl-nav-rail]');
  const navLogo = desktopNav?.querySelector('[data-wl-nav-logo]');
  const navItems = [...(desktopNav?.querySelectorAll('[data-wl-nav-item]') ?? [])];

  let hoverExpanded = false;
  let autoExpanded = false;
  let clickPinned = false;
  let collapseTimer = null;
  let activeSubmenuItem = null;

  const updateDesktopTopOffset = () => {
    if (!desktopNav || window.innerWidth < DESKTOP_BP) return;
    const announcement = document.getElementById('announcement-bar');
    if (!announcement) {
      desktopNav.style.setProperty('--wl-header-top', '16px');
      return;
    }
    const rect = announcement.getBoundingClientRect();
    const visibleBottom = Math.max(0, rect.bottom);
    const topPx = Math.max(16, Math.round(visibleBottom + 10));
    desktopNav.style.setProperty('--wl-header-top', `${topPx}px`);
  };

  const closeAllMegamenus = () => {
    navItems.forEach((item) => {
      item.classList.remove('is-active');
      item.querySelector('[data-wl-megamenu]')?.classList.remove('is-open');
      const link = item.querySelector('[data-wl-nav-link]');
      if (link?.hasAttribute('aria-expanded')) {
        link.setAttribute('aria-expanded', 'false');
      }
    });
    activeSubmenuItem = null;
  };

  const renderNavExpandedState = () => {
    if (!desktopNav) return;
    const shouldExpand = hoverExpanded || clickPinned || autoExpanded;
    desktopNav.classList.toggle('is-expanded', shouldExpand);
    if (!shouldExpand) {
      closeAllMegamenus();
    }
  };

  const openMegamenuForItem = (item) => {
    if (activeSubmenuItem === item) return;
    closeAllMegamenus();
    const menu = item.querySelector('[data-wl-megamenu]');
    if (!menu) return;
    item.classList.add('is-active');
    menu.classList.add('is-open');
    const link = item.querySelector('[data-wl-nav-link]');
    if (link?.hasAttribute('aria-expanded')) {
      link.setAttribute('aria-expanded', 'true');
    }
    activeSubmenuItem = item;
  };

  if (desktopNav && navRail) {
    updateDesktopTopOffset();
    window.addEventListener('scroll', updateDesktopTopOffset, { passive: true });
    window.addEventListener('resize', updateDesktopTopOffset, { passive: true });

    // Hover over logo expands the vertical navigation; hovering inside rail keeps it open
    navLogo?.addEventListener('mouseenter', () => {
      if (window.innerWidth < DESKTOP_BP) return;
      clearTimeout(collapseTimer);
      hoverExpanded = true;
      renderNavExpandedState();
    });

    navRail.addEventListener('mouseenter', () => {
      if (window.innerWidth < DESKTOP_BP) return;
      if (hoverExpanded || autoExpanded || clickPinned) {
        clearTimeout(collapseTimer);
      }
    });

    navRail.addEventListener('mouseleave', () => {
      if (window.innerWidth < DESKTOP_BP) return;
      clearTimeout(collapseTimer);
      collapseTimer = setTimeout(() => {
        hoverExpanded = false;
        clickPinned = false;
        closeAllMegamenus();
        renderNavExpandedState();
      }, 180);
    });

    navItems.forEach((item) => {
      item.addEventListener('mouseenter', () => {
        if (window.innerWidth < DESKTOP_BP) return;
        clearTimeout(collapseTimer);
        hoverExpanded = true;
        renderNavExpandedState();
        if (item.dataset.wlHasSubmenu === 'true') {
          openMegamenuForItem(item);
        } else {
          closeAllMegamenus();
        }
      });

      item.addEventListener('focusin', () => {
        if (window.innerWidth < DESKTOP_BP) return;
        hoverExpanded = true;
        renderNavExpandedState();
        if (item.dataset.wlHasSubmenu === 'true') {
          openMegamenuForItem(item);
        }
      });
    });

    // Trigger from PDP right-column hamburger icon
    document.addEventListener('click', (e) => {
      const pdpMenuTrigger = e.target.closest('[data-wl-pdp-menu-trigger]');
      if (!pdpMenuTrigger) return;
      e.preventDefault();

      if (window.innerWidth < DESKTOP_BP) {
        openMobileMenu();
      } else {
        clickPinned = !clickPinned;
        hoverExpanded = clickPinned;
        renderNavExpandedState();
      }
    });

    // Observe constrained-width sections & footer for automatic desktop expansion / collapse
    const constrainedSections = [...document.querySelectorAll('[data-wl-nav-auto-expand="true"]')];
    const footerEls = [...document.querySelectorAll('footer, [data-wl-nav-footer="true"]')];
    const visibleConstrained = new Set();
    let footerInActiveZone = false;

    const evaluateAutoExpand = () => {
      if (window.innerWidth < DESKTOP_BP) return;
      const footerEl = footerEls[0];
      if (footerEl) {
        const rect = footerEl.getBoundingClientRect();
        // Keep collapsed when footer enters the main upper/mid viewport area
        footerInActiveZone = rect.top < window.innerHeight * 0.55 && rect.bottom > 80;
      }

      if (footerInActiveZone) {
        autoExpanded = false;
      } else {
        autoExpanded = visibleConstrained.size > 0;
      }
      renderNavExpandedState();
    };

    if (constrainedSections.length > 0 && 'IntersectionObserver' in window) {
      const sectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              visibleConstrained.add(entry.target);
            } else {
              visibleConstrained.delete(entry.target);
            }
          });
          evaluateAutoExpand();
        },
        {
          rootMargin: '-15% 0px -35% 0px',
          threshold: 0.01,
        }
      );

      constrainedSections.forEach((sec) => sectionObserver.observe(sec));
      window.addEventListener('scroll', evaluateAutoExpand, { passive: true });
      evaluateAutoExpand();
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isMobileOpen) closeMobileMenu();
      if (hoverExpanded || clickPinned) {
        hoverExpanded = false;
        clickPinned = false;
        closeAllMegamenus();
        renderNavExpandedState();
      }
    }
  });
});
