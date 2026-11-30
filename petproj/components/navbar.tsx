"use client";

import Link from "@/components/Link";
import "./navbar.css";
import Image from "next/image";
import { LoadingOutlined } from "@ant-design/icons"; // you already use Ant icons
import { useState, useEffect, useMemo, useRef, memo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { fetchCart } from "@/app/store/slices/cartSlice";
import type { RootState, AppDispatch } from "@/app/store/store";
import { signOut } from "next-auth/react";
import { useAuth } from "@/context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import {
  updateCartItem,
  removeCartItem,
  setCartItems,
} from "@/app/store/slices/cartSlice";
import MobileCartModal from "./MobileCartModal";
import "bootstrap-icons/font/bootstrap-icons.css";
import { authUrl } from "@/lib/authRedirect";
import { PK_ONLY } from "@/lib/site";
import { VETS_AT_HOME } from "@/lib/homeContent";
import AppStoreBadges from "@/components/home/AppStoreBadges";

type NavLink = { name: string; href: string; pkOnly?: boolean; appOnly?: boolean };

/** Small "App" tag on a nav link for a feature that lives in the Paltuu app. */
function AppBadge() {
  return (
    <span className="ml-1.5 inline-block -translate-y-px rounded-full bg-white px-1.5 py-px align-middle text-[10px] font-bold uppercase tracking-wide text-primary">
      App
    </span>
  );
}

interface OverrideLink {
  name: string;
  href: string;
}
interface OverrideDropdownItem {
  href: string;
  label: string;
  icon: string;
  isAction?: boolean;
}

const HOME_SEGMENTS = ["home", "p", "cats", "dogs", "birds", "rabbits", "fish", "reptiles"];

/** Icon beside each link in the mobile drawer, keyed by the link's path. */
const NAV_ICONS: Record<string, string> = {
  home: "bi-house-door",
  "browse-pets": "bi-heart",
  "pet-care": "bi-clipboard2-pulse",
  open: "bi-hospital", // Vets at Home: /open?path=express-vet
};
const navIcon = (href: string) => NAV_ICONS[href.replace(/^\//, "").split(/[?/]/)[0]] ?? "bi-grid";

const Navbar = ({
  linksOverride,
  dropdownOverride,
  logoHref,
  hideCart = true,
}: {
  linksOverride?: OverrideLink[];
  dropdownOverride?: OverrideDropdownItem[];
  logoHref?: string;
  hideCart?: boolean;
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false); // mobile drawer: account links slid open
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [markingAsRead, setMarkingAsRead] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notificationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFetchedNotificationUserId = useRef<string | null>(null);
  const isFetchingNotifications = useRef(false);

  const handleMouseEnter = () => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    setIsDropdownOpen(true);
  };

  const handleMouseLeave = () => {
    // Set a longer timeout to allow moving to dropdown
    hideTimeoutRef.current = setTimeout(() => setIsDropdownOpen(false), 300);
  };

  const handleNotificationMouseEnter = () => {
    if (notificationTimeoutRef.current) {
      clearTimeout(notificationTimeoutRef.current);
      notificationTimeoutRef.current = null;
    }
    setShowNotifications(true);
  };

  const handleNotificationMouseLeave = () => {
    // Set a longer timeout to allow moving to dropdown
    notificationTimeoutRef.current = setTimeout(() => setShowNotifications(false), 300);
  };

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
    };
  }, []);

  // Authentication handled by AuthContext
  const { isAuthenticated, user, logout: apiLogout, isHydrating } = useAuth();

  const router = useRouter(); // Router for navigation

  const handleLogout = async () => {
    try {
      await apiLogout(); // Use the AuthContext logout
    } catch (error) {
      console.error("Logout error:", error);
      // Force redirect as fallback
      window.location.href = "/auth";
    }
  };

  type UserRole =
    | "guest"
    | "regular user"
    | "vet"
    | "admin"
    | "shelter admin"
    | "shop admin"
    | "ecommerce admin";

  // Determine role
  const userRole: UserRole = (user?.role as UserRole) || "guest";

  const navbarBackground: Record<UserRole, string> = {
    guest: "#A03048",
    "regular user": "#A03048",
    vet: "#480777",
    admin: "#065758",
    "shelter admin": "#004a99",
    "shop admin": "#b86b00",
    "ecommerce admin": "#004a99",
  };

  // Updated dropdown items with isAction flag
  const defaultDropdownItems = [
    {
      href:
        userRole === "admin"
            ? "/admin-panel"
            : userRole === "shop admin"
              ? "/shop-panel"
              : userRole === "shelter admin"
                ? "/rescue-panel"
                : "/my-profile",
      label:
        userRole === "admin"
            ? "Admin Panel"
            : userRole === "shop admin"
              ? "Shop Panel"
              : userRole === "shelter admin"
                ? "Rescue Panel"
                : "My Profile",
      icon: "bi-person-circle", // 👈 same as desktop
      isAction: false,
    },
    {
      href: "/my-listings",
      label: "My Listings",
      icon: "bi-card-list",
      isAction: false,
    },
    {
      href: "/my-applications",
      label: "My Applications",
      icon: "bi-file-earmark-text",
      isAction: false,
    },
    // Phase 1: My Orders hidden while Bazaar is paused
    // {
    //   href: "/my-orders",
    //   label: "My Orders",
    //   icon: "bi-bag",
    //   isAction: false,
    // },
    {
      href: "/notifications",
      label: "Notifications",
      icon: "bi-bell",
      isAction: false,
    },
    {
      href: "/logout",
      label: "Logout",
      icon: "bi-box-arrow-right",
      isAction: true,
    },
  ];
  const dropdownItems = dropdownOverride || defaultDropdownItems;

  const navbarStyle = { backgroundColor: navbarBackground[userRole] };

  const displayName = user?.name || user?.email || "User";

  const profileImage = user?.profile_image_url || "/no-profile/no-profile.jpg";


  // Cart state for navbar dropdown
  const [cartOpen, setCartOpen] = useState(false);
  const dispatch = useDispatch<AppDispatch>();
  const cartState = useSelector((state: RootState) => state.cart);
  const cartHideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathname = usePathname();

  const cartItemsNav = cartState.items ?? [];
  const cartLoading = cartState.loading ?? false;
  // Fetch cart on mount - Redux thunk now has a condition to prevent redundant fetches
  useEffect(() => {
    if (!isHydrating) {
      dispatch(fetchCart());
    }
  }, [dispatch, isHydrating]);
  // Bounce animation for cart button
  const [bounce, setBounce] = useState(false);
  const prevTotalRef = useRef(0);
  const totalCartItems = cartItemsNav.reduce((sum, item) => sum + item.qty, 0);

  useEffect(() => {
    if (totalCartItems > prevTotalRef.current) {
      setBounce(true);
      setTimeout(() => setBounce(false), 500); // 0.5s bounce
    }
    prevTotalRef.current = totalCartItems;
  }, [totalCartItems]);

  // Mark notifications as read
  const markNotificationsAsRead = async () => {
    console.log('markNotificationsAsRead called');
    console.log('User role:', user?.role);
    console.log('User ID:', user?.id || user?.user_id);

    if (user?.role === 'shelter admin' && (user?.id || user?.user_id)) {
      setMarkingAsRead(true);
      try {
        const uid = user.id || user.user_id;
        console.log('Making API call to mark notifications as read for user:', uid);

        const response = await fetch(`/api/v1/notifications`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ mark_all_read: true }),
        });

        console.log('API response status:', response.status);

        if (response.ok) {
          const data = await response.json();
          console.log('API response data:', data);

          // Update local state
          setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
          setUnreadCount(0);
          console.log('Notifications marked as read successfully');
        } else {
          const errorData = await response.json();
          console.error('Failed to mark notifications as read:', errorData);
        }
      } catch (error) {
        console.error('Error marking notifications as read:', error);
      } finally {
        setMarkingAsRead(false);
      }
    } else {
      console.log('User not authorized or missing user ID');
    }
  };


  // Fetch notifications for rescue panel users
  useEffect(() => {
    const fetchNotifications = async () => {
      const uid = user?.id || user?.user_id;
      if (user?.role === 'shelter admin' && uid) {
        // Prevent redundant fetches if already fetching or already fetched for this user
        if (isFetchingNotifications.current || lastFetchedNotificationUserId.current === uid) {
          return;
        }

        try {
          isFetchingNotifications.current = true;
          const response = await fetch(`/api/v1/notifications`);
          if (response.ok) {
            const data = await response.json();
            setNotifications(data || []);
            setUnreadCount(data?.filter((n: any) => !n.is_read).length || 0);
            lastFetchedNotificationUserId.current = String(uid);
          }
        } catch (error) {
          console.error('Error fetching notifications:', error);
        } finally {
          isFetchingNotifications.current = false;
        }
      }
    };

    if (user?.role !== 'shelter admin') return;

    fetchNotifications();
    // Refresh every 2 minutes, only while the tab is visible. Every poll is a
    // billed Vercel request, so a background tab must not keep polling (PALTU-183).
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      // Allow periodic refresh even if already fetched
      lastFetchedNotificationUserId.current = null;
      fetchNotifications();
    };
    const interval = setInterval(refresh, 120000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [user?.id, user?.user_id, user?.role]);

  // Cart dropdown mouse handlers
  const handleCartMouseEnter = () => {
    if (cartHideTimeout.current) clearTimeout(cartHideTimeout.current);
    setCartOpen(true);
  };
  const handleCartMouseLeave = () => {
    if (cartHideTimeout.current) clearTimeout(cartHideTimeout.current);
    cartHideTimeout.current = setTimeout(() => setCartOpen(false), 350);
  };

  // Log the auth context props as soon as they are fetched
  useEffect(() => {
    // console.log("AuthContext - User:", user);
    // console.log("AuthContext - Role:", userRole);
    // console.log("AuthContext - isAuthenticated:", isAuthenticated);
  }, [user, isAuthenticated]); // Logs when these values update

  // Navigation Links
  // pkOnly links are hidden on paltuu.org (lib/site.ts). appOnly marks a
  // feature that lives in the app; the website only teases it.
  const defaultLinks: NavLink[] = [
    { name: "Home", href: "home" },
    { name: "Adopt", href: "browse-pets" },
    // { name: "Bazaar", href: "bazaar" }, // Phase 1: Bazaar paused
    { name: "Pet Care", href: "pet-care", pkOnly: true },
    { name: "Vets at Home", href: VETS_AT_HOME.deepLink.slice(1), pkOnly: true, appOnly: true },
    //{ name: "Paltuu AI", href: "llm" },
  ];
  const links: NavLink[] = linksOverride || defaultLinks;


  const activeLink = useMemo(() => {
    const segment = pathname.split("/")[1] ?? "";
    // Forum and post pages live at the top level (/cats, /cats/persian, /p/123) but belong to Home.
    return HOME_SEGMENTS.includes(segment) ? "home" : segment;
  }, [pathname]);

  // The query string, read after mount and on each route change. Only links
  // whose href carries one need it (Vets at Home is /open?path=express-vet).
  // Not useSearchParams: the navbar sits in the root layout outside any
  // Suspense, so that hook would make it render client-only on static pages.
  const [search, setSearch] = useState("");
  useEffect(() => {
    setSearch(window.location.search);
  }, [pathname]);

  const isActiveLink = (href: string) => {
    const [path, query] = href.split("?");
    if (path !== activeLink) return false;
    if (!query) return true;
    // Every param in the link must match the URL: /open is also where shared
    // posts, profiles and pets land, and those must not underline Vets at Home.
    const current = new URLSearchParams(search);
    return Array.from(new URLSearchParams(query)).every(([key, value]) => current.get(key) === value);
  };

  const dropdownWidth = `${Math.max(
    displayName.length,
    ...dropdownItems.map((item) => item.label.length)
  ) *
    10 +
    50
    }px`;

  const closeMenu = () => setIsMenuOpen(false);

  // While the drawer is open the page behind it doesn't scroll, and Escape closes it.
  useEffect(() => {
    if (!isMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isMenuOpen]);

  const [loading, setLoading] = useState<"cart" | "checkout" | null>(null);

  const handleLogoClick = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNavigate = (path: string, type: "cart" | "checkout") => {
    setLoading(type);
    router.push(path);
  };

  // ✅ Reset loading when route changes
  useEffect(() => {
    if (loading) {
      setLoading(null);
    }
  }, [pathname]);

  return (
    <nav className="navbar" style={navbarStyle}>
      {/* Mobile Navbar Top Row */}
      <div className="flex items-center justify-between w-full lg:hidden px-4 py-3">
        {/* Left: Hamburger */}
        <button
          className="hamburger"
          aria-label="Open menu"
          aria-expanded={isMenuOpen}
          onClick={() => {
            setAccountOpen(false);
            setIsMenuOpen(true);
          }}
        >
          <div className="hamburger-line z-40" />
          <div className="hamburger-line z-40" />
          <div className="hamburger-line z-40" />
        </button>

        {/* Center: Logo */}
        <Link href={logoHref || "/"} className="logo" onClick={handleLogoClick}>
          <Image src="/paltu_logo.svg" alt="Logo" width={200} height={80} priority />
        </Link>

        {/* Right: Cart — Phase 1: hidden while Bazaar is paused */}
        {/* <div className="flex items-center right-2">
          {!hideCart && (
            <button
              onClick={() => setIsCartModalOpen(true)}
              className={`absolute right-6 top-1/2 -translate-y-1/2 z-20 p-2 rounded-md bg-white/10 hover:bg-white/20 ${bounce ? "animate-bounce" : ""
                }`}
            >
              <i className="bi bi-cart3 text-white text-lg" />
              {totalCartItems > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex items-center justify-center rounded-full bg-red-500 text-white text-xs px-1.5 py-0.5">
                  {totalCartItems}
                </span>
              )}
            </button>
          )}
        </div> */}
        <div className="w-8" />
      </div>

      {/* Mobile drawer + backdrop (PALTU-195) */}
      <div
        className={`fixed inset-0 z-[9998] lg:hidden ${isMenuOpen ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        {/* Backdrop */}
        <div
          className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${isMenuOpen ? "opacity-100" : "opacity-0"}`}
          onClick={closeMenu}
        />

        {/* Drawer */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={`absolute left-0 top-0 z-[9999] flex h-full w-[82%] max-w-sm flex-col overflow-hidden rounded-r-3xl shadow-2xl transition-transform duration-300 ease-out ${isMenuOpen ? "translate-x-0" : "-translate-x-full"}`}
          style={{ backgroundColor: navbarBackground[userRole] }}
        >
          {/* Two soft glows so the panel isn't one flat colour. */}
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-black/20 blur-3xl" />

          {/* Header: logo and close */}
          <div className="relative flex items-center justify-between px-5 pb-2 pt-5">
            <Link href={logoHref || "/"} onClick={closeMenu} className="block w-32">
              <Image src="/paltu_logo.svg" alt="Paltuu" width={200} height={80} className="h-auto w-full" />
            </Link>
            <button
              type="button"
              aria-label="Close menu"
              onClick={closeMenu}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <i className="bi bi-x-lg text-sm" />
            </button>
          </div>

          <div className="relative flex-1 overflow-y-auto px-4 pb-6 pt-3">
            {/* Account card. The nameplate slides the account links open and shut. */}
            {isAuthenticated ? (
              <div className="rounded-2xl bg-white/10 ring-1 ring-white/15">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-expanded={accountOpen}
                  aria-controls="mobile-account-menu"
                  className="flex w-full items-center gap-3 px-3 py-3 text-left"
                >
                  <Image
                    src={profileImage}
                    alt=""
                    width={44}
                    height={44}
                    className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white/40"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-white">{displayName}</span>
                    <span className="block text-xs text-white/70">Your account</span>
                  </span>
                  <i
                    className={`bi bi-chevron-down text-sm text-white/80 transition-transform duration-300 ${accountOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {/* 0fr -> 1fr animates the height to fit whatever the list holds. */}
                <div
                  id="mobile-account-menu"
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${accountOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                >
                  <div className="overflow-hidden">
                    <ul className="border-t border-white/10 p-1.5">
                      {dropdownItems.map((item, i) => {
                        const row =
                          "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-white transition-colors hover:bg-white/10";
                        const inner = (
                          <>
                            <i className={`bi ${item.icon} w-5 text-center text-base text-white/80`} />
                            {item.label}
                          </>
                        );
                        return (
                          <li
                            key={item.href}
                            className={`transition duration-300 ease-out ${accountOpen ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"} ${item.isAction ? "mt-1 border-t border-white/10 pt-1" : ""}`}
                            style={{ transitionDelay: accountOpen ? `${60 + i * 35}ms` : "0ms" }}
                          >
                            {item.isAction ? (
                              <button
                                type="button"
                                className={row}
                                onClick={() => {
                                  closeMenu();
                                  handleLogout();
                                }}
                              >
                                {inner}
                              </button>
                            ) : (
                              <Link href={item.href} onClick={closeMenu} className={row}>
                                {inner}
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            ) : isHydrating ? (
              <div className="h-[68px] animate-pulse rounded-2xl bg-white/10" />
            ) : (
              <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
                <p className="text-[15px] font-semibold text-white">Welcome to Paltuu</p>
                <p className="mt-0.5 text-xs text-white/70">Log in to post, adopt and save pets.</p>
                <Link
                  href={authUrl(pathname)}
                  onClick={closeMenu}
                  className="mt-3 block rounded-full bg-white py-2 text-center text-sm font-bold"
                  style={{ color: navbarBackground[userRole] }}
                >
                  Log in
                </Link>
              </div>
            )}

            {/* Nav links */}
            <p className="px-2 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-wider text-white/50">Explore</p>
            <ul className="space-y-1">
              {links.map((link) => {
                const active = isActiveLink(link.href);
                return (
                  <li key={link.href} className={link.pkOnly ? PK_ONLY : undefined}>
                    <Link
                      href={`/${link.href}`}
                      onClick={closeMenu}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-2 py-2 text-[15px] font-medium text-white transition-colors ${active ? "bg-white/15" : "hover:bg-white/10"}`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base ${active ? "bg-white" : "bg-white/10"}`}
                        style={active ? { color: navbarBackground[userRole] } : undefined}
                      >
                        <i className={`bi ${navIcon(link.href)}`} />
                      </span>
                      <span className="flex-1">
                        {link.name}
                        {link.appOnly && <AppBadge />}
                      </span>
                      <i className="bi bi-chevron-right text-xs text-white/40" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Footer: the app */}
          <div className="relative border-t border-white/10 px-5 pb-6 pt-4">
            <p className="text-sm font-semibold text-white">Get the Paltuu app</p>
            <AppStoreBadges className="mt-2.5 !gap-2 [&_img]:!h-9" />
          </div>
        </div>
      </div>

      {/* Rest of the desktop code remains unchanged */}
      <div className="hidden lg:flex items-center justify-between w-full">
        {/* Logo */}
        <div className="logo hidden lg:block">
          <Link href={logoHref || "/"} onClick={handleLogoClick}>
            <Image src="/paltu_logo.svg" alt="Logo" width={200} height={80} />
          </Link>
        </div>

        {/* Desktop navigation links */}
        <div className="navLinks hidden lg:flex items-center gap-5">
          {links.map((link) => (
            <Link key={link.href} href={`/${link.href}`} className={link.pkOnly ? PK_ONLY : undefined}>
              <span
                className={`relative after:absolute after:left-0 after:-bottom-1 after:w-0 after:h-[2px] after:bg-[#ffffff] after:transition-all after:duration-300 hover:after:w-full ${isActiveLink(link.href) ? "after:w-full" : "after:w-0"
                  }`}
                style={{ cursor: "pointer" }}
              >
                {link.name}
                {link.appOnly && <AppBadge />}
              </span>
            </Link>
          ))}
        </div>

        <div className="hidden lg:flex items-center gap-8 mr-14">
          {/* Cart — Phase 1: hidden while Bazaar is paused */}
          {false && !hideCart && (
            <div
              className="relative"
              onMouseEnter={handleCartMouseEnter}
              onMouseLeave={handleCartMouseLeave}
            >
              <button
                onClick={() => setCartOpen((v) => !v)}
                className={`flex items-center gap-2 cartBtn p-2 rounded-md bg-white/10 hover:bg-white/20 ${bounce ? "animate-bounce" : ""
                  }`}
              >
                <i className="bi bi-cart3 text-white" />
                <span className="sr-only">Cart</span>
                {totalCartItems > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center rounded-full bg-red-500 text-white text-xs px-2 py-0.5">
                    {totalCartItems}
                  </span>
                )}
              </button>

              {cartOpen && (
                <div className="absolute right-0 mt-2 w-96 bg-white rounded-2xl shadow-lg z-30 p-4 text-sm">
                  <div className="flex items-center justify-between font-medium mb-3">
                    <div>Cart</div>
                    <div className="text-xs text-gray-500">
                      {totalCartItems} items
                    </div>
                  </div>

                  {cartState.loading ? (
                    <div className="text-gray-500">Loading...</div>
                  ) : cartItemsNav.length === 0 ? (
                    <div className="text-gray-500">Your cart is empty.</div>
                  ) : (
                    <div className="divide-y max-h-64 overflow-auto">
                      {cartItemsNav.map((it, index) => {
                        const uniqueKey = `${it.id}-${it.variantTitle ?? ""
                          }-${JSON.stringify(it.attributes ?? [])}-${index}`;

                        return (
                          <div
                            key={uniqueKey}
                            className="py-3 flex items-center gap-4"
                          >
                            {/* Image */}
                            <div className="w-14 h-14 rounded overflow-hidden bg-gray-100 flex-shrink-0">
                              <img
                                src={it.image ?? "/placeholder-product.jpg"}
                                alt={it.title ?? "cart item"}
                                className="w-full h-full object-cover"
                              />
                            </div>

                            {/* Details */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="font-medium break-words">
                                  {it.title}
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();

                                    // Generate unique key for frontend filtering (for variant differentiation)
                                    const cartItemUniqueKey = `${it.id}-${it.variantTitle ?? ""
                                      }-${JSON.stringify(it.attributes ?? [])}`;

                                    // 🔹 Dispatch backend delete using the real id
                                    dispatch(
                                      removeCartItem({
                                        cartItemId: it.id,
                                      })
                                    );

                                    // 🔹 Remove visually from Redux store using your variant-aware key
                                    dispatch(
                                      setCartItems(
                                        cartItemsNav.filter((item) => {
                                          const itemKey = `${item.id}-${item.variantTitle ?? ""
                                            }-${JSON.stringify(
                                              item.attributes ?? []
                                            )}`;
                                          return itemKey !== cartItemUniqueKey;
                                        })
                                      )
                                    );
                                  }}
                                  aria-label={`Remove ${it.title} from cart`}
                                  title="Remove"
                                  className="ml-2 text-gray-400 hover:text-red-500 focus:outline-none bg-transparent border-none"
                                >
                                  <i className="bi bi-trash text-lg"></i>
                                </button>
                              </div>

                              {/* Variant */}
                              {/* {it.variantTitle && (
                                <div className="text-xs text-gray-500">
                                  Variant:{" "}
                                  <span className="text-gray-700">
                                    {it.variantTitle}
                                  </span>
                                </div>
                              )} */}

                              {it.attributes && (
                                <div className="text-xs text-gray-500">
                                  {Object.entries(it.attributes)
                                    .map(([key, val]) => `${key}: ${val}`)
                                    .join(", ")}
                                </div>
                              )}

                              {/* Quantity */}
                              <div className="text-xs text-gray-500">
                                Qty: {it.qty}
                              </div>
                            </div>

                            {/* Price */}
                            <div className="text-sm font-semibold">
                              PKR {(it.price * it.qty).toLocaleString()}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="border-t mt-3 pt-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-sm text-gray-600">Subtotal</div>
                      <div className="text-sm font-semibold">
                        PKR{" "}
                        {cartItemsNav
                          .reduce((sum, i) => sum + i.price * i.qty, 0)
                          .toLocaleString()}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {/* 🛒 Go to Cart */}
                      <Link
                        href="/cart"
                        prefetch
                        onClick={(e) => {
                          if (loading)
                            e.preventDefault(); // block multiple clicks
                          else handleNavigate("/cart", "cart");
                        }}
                        className={`flex-1 text-center py-2 rounded-lg font-medium flex items-center justify-center gap-2 transition ${loading === "cart"
                          ? "bg-primary text-white cursor-wait"
                          : "bg-primary text-white hover:bg-primary/90"
                          }`}
                      >
                        {loading === "cart" ? (
                          <>
                            <LoadingOutlined className="text-white text-sm animate-spin" />
                            <span>Loading...</span>
                          </>
                        ) : (
                          "View Cart"
                        )}
                      </Link>

                      {/* 💳 Checkout */}
                      <Link
                        href="/checkout"
                        prefetch
                        onClick={(e) => {
                          if (cartItemsNav.length === 0 || loading) {
                            e.preventDefault();
                            return;
                          }
                          handleNavigate("/checkout", "checkout");
                        }}
                        className={`flex-1 text-center py-2 rounded-lg font-medium flex items-center justify-center gap-2 ${cartItemsNav.length === 0
                          ? "text-gray-400 border border-gray-300 cursor-not-allowed bg-gray-100"
                          : loading === "checkout"
                            ? "text-primary border border-primary cursor-wait"
                            : "text-primary border border-primary hover:bg-primary/5"
                          }`}
                      >
                        {loading === "checkout" ? (
                          <>
                            <LoadingOutlined className="text-primary text-sm animate-spin" />
                            <span>Loading...</span>
                          </>
                        ) : (
                          "Checkout"
                        )}
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {isAuthenticated ? (
            <>
              {/* Notifications - Only for shelter admins */}
              {user?.role === 'shelter admin' && (
                <div
                  className="relative mr-4"
                  onMouseEnter={handleNotificationMouseEnter}
                  onMouseLeave={handleNotificationMouseLeave}
                >
                  <button
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="relative p-2 text-gray-600 hover:text-primary transition-colors flex items-center"
                  >
                    <i className="bi bi-bell text-2xl text-gray-600"></i>
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Notifications Dropdown */}
                  {showNotifications && (
                    <div
                      className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-y-auto"
                      onMouseEnter={handleNotificationMouseEnter}
                      onMouseLeave={handleNotificationMouseLeave}
                    >
                      <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                        <h3 className="font-semibold text-gray-800">Notifications</h3>
                        {unreadCount > 0 && (
                          <button
                            onClick={() => {
                              console.log('Mark all as read button clicked');
                              markNotificationsAsRead();
                            }}
                            disabled={markingAsRead}
                            className={`text-xs font-medium ${markingAsRead
                              ? 'text-gray-400 cursor-not-allowed'
                              : 'text-blue-600 hover:text-blue-800'
                              }`}
                          >
                            {markingAsRead ? 'Marking...' : 'Mark all as read'}
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="p-4 text-center text-gray-500">No notifications</div>
                        ) : (
                          notifications.map((notification) => {
                            const timeAgo = (() => {
                              const now = new Date().getTime();
                              const sent = new Date(notification.date_sent).getTime();
                              const diffHours = Math.floor((now - sent) / (1000 * 60 * 60));
                              if (diffHours < 1) return 'Just now';
                              if (diffHours < 24) return `${diffHours}h ago`;
                              const diffDays = Math.floor(diffHours / 24);
                              return `${diffDays}d ago`;
                            })();
                            return (
                              <div key={notification.notification_id} className="p-4 border-b border-gray-100 hover:bg-gray-50">
                                <div className="text-sm text-gray-800">{notification.notification_content}</div>
                                <div className="text-xs text-gray-500 mt-1">{timeAgo}</div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div
                className="relative group"
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              >
                <button
                  className="flex items-center justify-center gap-2 loginBtn relative overflow-hidden"
                  style={{ minWidth: dropdownWidth }}
                >
                  {/* Profile Image with Badge - Updated nameplate */}
                  <div className="relative">
                    <Image
                      src={profileImage}
                      alt="Profile"
                      width={40}
                      height={40}
                      className="w-10 h-10 rounded-full object-cover border-2 border-white/30 transition-all duration-300"
                    />
                  </div>

                  {/* User Name - shown only on desktop */}
                  <div>
                    <span className="text-sm font-medium">{displayName}</span>
                  </div>

                  {/* Badges */}
                  <div className="flex items-center gap-1">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className={`transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""
                        }`}
                    >
                      <path
                        d="M6 9L12 15L18 9"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </button>

                {isAuthenticated && isDropdownOpen && (
                  <div
                    className="dropdown-menu absolute right-0 bg-white shadow-lg z-20 rounded-2xl py-2 text-sm font-medium"
                    style={{
                      top: "calc(100% + 0.5rem)",
                      width: dropdownWidth,
                    }}
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                  >
                    {dropdownOverride && dropdownOverride.length ? (
                      // Render only overridden items (e.g., Home, Logout) for panels
                      <div>
                        {(dropdownOverride as any).map((item: any) =>
                          item.isAction ? (
                            <div
                              key={item.href}
                              onClick={handleLogout}
                              className="dropdown-item flex items-center gap-3 px-4 py-2 text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <i className="bi bi-box-arrow-right"></i>{" "}
                              {item.label}
                            </div>
                          ) : (
                            <Link key={item.href} href={item.href}>
                              <div className="dropdown-item flex items-center gap-3 px-4 py-2 hover:bg-gray-100 cursor-pointer">
                                {item.label}
                              </div>
                            </Link>
                          )
                        )}
                      </div>
                    ) : (
                      <>
                        {/* Profile / Panel */}
                        <Link
                          href={
                            userRole === "regular user" || userRole === "vet"
                                ? "/my-profile"
                                : userRole === "admin"
                                  ? "/admin-panel"
                                  : "/"
                          }
                        >
                          <div className="dropdown-item flex items-center gap-3 px-4 py-2 hover:bg-gray-100 hover:rounded-t-2xl cursor-pointer">
                            <i className="bi bi-person-circle text-gray-600"></i>
                            {userRole === "vet"
                              ? "Vet Panel"
                              : userRole === "regular user"
                                ? "My Profile"
                                : userRole === "admin"
                                  ? "Admin Panel"
                                  : "Home"}
                          </div>
                        </Link>
                        {/* Phase 1: Orders hidden while Bazaar is paused */}
                        {false && userRole === "admin" && (
                          <Link href="/orders">
                            <div className="dropdown-item flex items-center gap-3 px-4 py-2 hover:bg-gray-100 cursor-pointer">
                              <i className="bi bi-card-list text-gray-600"></i>{" "}
                              Orders
                            </div>
                          </Link>
                        )}
                        <Link href="/my-listings">
                          <div className="dropdown-item flex items-center gap-3 px-4 py-2 hover:bg-gray-100 cursor-pointer">
                            <i className="bi bi-card-list text-gray-600"></i> My
                            Listings
                          </div>
                        </Link>
                        <Link href="/my-applications">
                          <div className="dropdown-item flex items-center gap-3 px-4 py-2 hover:bg-gray-100 cursor-pointer">
                            <i className="bi bi-file-earmark-text text-gray-600"></i>{" "}
                            My Applications
                          </div>
                        </Link>
                        {/* Phase 1: My Orders hidden while Bazaar is paused */}
                        {/* <Link href="/my-orders">
                          <div className="dropdown-item flex items-center gap-3 px-4 py-2 hover:bg-gray-100 cursor-pointer">
                            <i className="bi bi-bag text-gray-600"></i> My Orders
                          </div>
                        </Link> */}
                        <Link href="/notifications">
                          <div className="dropdown-item flex items-center gap-3 px-4 py-2 hover:bg-gray-100 cursor-pointer">
                            <i className="bi bi-bell text-gray-600"></i>{" "}
                            Notifications
                          </div>
                        </Link>
                        <div className="border-t my-1"></div>
                        <div
                          onClick={handleLogout}
                          className="dropdown-item flex items-center gap-3 px-4 py-2 text-red-600 hover:bg-red-50 hover:rounded-b-2xl cursor-pointer"
                        >
                          <i className="bi bi-box-arrow-right"></i> Logout
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : isHydrating ? (
            <div className="h-10 w-24 rounded-full bg-white/20 animate-pulse" />
          ) : (
            <Link href={authUrl(pathname)}>
              <button className="flex items-center justify-center gap-2 loginBtn">
                Login
              </button>
            </Link>
          )}
        </div>
      </div>
      {/* Phase 1: MobileCartModal hidden while Bazaar is paused */}
      {/* <MobileCartModal
        isOpen={isCartModalOpen}
        onClose={() => setIsCartModalOpen(false)}
      /> */}
    </nav>
  );
};

// Memoized so re-renders of NavbarWrapper (which subscribes to pathname just
// to decide whether to hide the navbar on certain routes) don't cascade into
// re-rendering this whole tree when Navbar's own props haven't changed. Navbar
// still re-renders on its own when pathname/auth/cart state it actually reads
// changes (e.g. active-link highlighting) — that's expected and cheap.
export default memo(Navbar);
