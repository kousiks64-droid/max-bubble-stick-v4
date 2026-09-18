/* =========================================================
   MAX BUBBLE STICK
   DEALER PRICE MANAGER V4
   FINAL CLEAN SCRIPT
========================================================= */

"use strict";

/* =========================================================
   CONFIGURATION
========================================================= */

const API_URL =
    window.CONFIG &&
    CONFIG.API_URL &&
    !CONFIG.API_URL.includes("PASTE_YOUR")
        ? CONFIG.API_URL
        : "https://script.google.com/macros/s/AKfycbyfh5mni8h3Q6B4RPyPTRray9avZ2WN0wRFjSQ9KGAONuJ_Mh_CPJ5M6xCzRYwPOQK2/exec";

const MAX_SUGGESTIONS =
    window.CONFIG?.MAX_SUGGESTIONS || 10;

const RECENT_LIMIT =
    window.CONFIG?.RECENT_LIMIT || 5;


/* =========================================================
   APPLICATION STATE
========================================================= */

let dealers = [];
let searchResults = [];
let currentDealer = null;

let recentDealers = loadStorage(
    "maxBubbleRecentDealers",
    []
);

let favouriteDealers = loadStorage(
    "maxBubbleFavouriteDealers",
    []
);


/* =========================================================
   DOM ELEMENTS
========================================================= */

const searchBox =
    document.getElementById("searchBox");

const suggestions =
    document.getElementById("suggestions");

const result =
    document.getElementById("result");

const loading =
    document.getElementById("loading");

const dealerCount =
    document.getElementById("dealerCount");

const productCount =
    document.getElementById("productCount");

const recentList =
    document.getElementById("recentList");


/* =========================================================
   APPLICATION START
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    setupSearchEvents();

    displayRecentDealers();

    updateConnectionStatus(navigator.onLine);

    loadDealerDatabase();

});


/* =========================================================
   LOAD DATABASE
========================================================= */

async function loadDealerDatabase() {

    // If there is no internet, immediately use the last saved copy.
    if (!navigator.onLine) {
        if (loadLocalDealerDatabase()) {
            showOfflineDatabaseReady();
        } else {
            showDatabaseError(true);
        }
        return;
    }

    setLoading(true, "Loading Dealer Database...");

    try {

        const response = await fetch(
            API_URL,
            {
                method: "GET",
                cache: "no-store"
            }
        );

        if (!response.ok) {
            throw new Error(`Server returned ${response.status}`);
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Invalid database format");
        }

        dealers = normalizeDealers(data);

        // Save a complete local copy for offline rate searching.
        saveLocalDealerDatabase(dealers);

        searchResults = dealers.slice();

        updateDashboard();
        setLoading(false);
        updateConnectionStatus(true);

        showDatabaseReady();

    }

    catch (error) {

        console.error("Database Error:", error);

        // Internet may have disappeared while the request was running.
        if (loadLocalDealerDatabase()) {
            setLoading(false);
            showOfflineDatabaseReady();
        } else {
            setLoading(false);
            showDatabaseError(false);
        }

    }

}


/* =========================================================
   NORMALIZE DATABASE
========================================================= */

function normalizeDealers(data) {

    return data

        .filter(item => item)

        .map(item => {

            const party =
                item.party ||
                item.dealer ||
                item.name ||
                "";

            const prices =
                item.prices &&
                typeof item.prices === "object"
                    ? item.prices
                    : {};

            return {

                party: String(party).trim(),

                prices: prices

            };

        })

        .filter(item =>
            item.party.length > 0
        );

}


/* =========================================================
   DASHBOARD
========================================================= */

function updateDashboard() {

    if (dealerCount) {

        dealerCount.textContent =
            dealers.length;

    }

    const products =
        getAllProducts();

    if (productCount) {

        productCount.textContent =
            products.length;

    }

}


/* =========================================================
   GET ALL PRODUCTS
========================================================= */

function getAllProducts() {

    const productSet =
        new Set();

    dealers.forEach(dealer => {

        Object.keys(
            dealer.prices || {}
        ).forEach(product => {

            productSet.add(product);

        });

    });

    return Array.from(productSet);

}


/* =========================================================
   SEARCH EVENTS
========================================================= */

function setupSearchEvents() {

    if (!searchBox) return;


    /* -------------------------
       Typing
    ------------------------- */

    searchBox.addEventListener(
        "input",
        handleSearch
    );


    /* -------------------------
       Keyboard
    ------------------------- */

    searchBox.addEventListener(
        "keydown",
        handleKeyboard
    );


    /* -------------------------
       Outside Click
    ------------------------- */

    document.addEventListener(
        "click",
        event => {

            if (
                !event.target.closest(
                    ".search-section"
                )
            ) {

                hideSuggestions();

            }

        }
    );

}


/* =========================================================
   SEARCH
========================================================= */

function handleSearch() {

    const keyword =
        searchBox.value
            .trim()
            .toLowerCase();


    hideSuggestions();


    if (!keyword) {

        searchResults =
            dealers.slice();

        clearResult();

        return;

    }


    searchResults =
        dealers.filter(
            dealer => {

                const name =
                    dealer.party
                        .toLowerCase();

                return matchesSearch(
                    name,
                    keyword
                );

            }
        );


    displaySuggestions(
        searchResults,
        keyword
    );

}


/* =========================================================
   SMART SEARCH MATCH
========================================================= */

function matchesSearch(
    name,
    keyword
) {

    if (
        name.includes(keyword)
    ) {

        return true;

    }


    const words =
        keyword
            .split(/\s+/)
            .filter(Boolean);


    return words.every(
        word =>
            name.includes(word)
    );

}


/* =========================================================
   SUGGESTIONS
========================================================= */

function displaySuggestions(
    list,
    keyword
) {

    if (!suggestions) return;


    suggestions.innerHTML = "";


    if (list.length === 0) {

        const noResult =
            document.createElement(
                "div"
            );

        noResult.className =
            "suggestion";

        noResult.textContent =
            "❌ Dealer Not Found";

        suggestions.appendChild(
            noResult
        );

        return;

    }


    list
        .slice(
            0,
            MAX_SUGGESTIONS
        )
        .forEach(
            dealer => {

                const item =
                    document.createElement(
                        "div"
                    );

                item.className =
                    "suggestion";

                item.innerHTML =
                    highlightText(
                        dealer.party,
                        keyword
                    );


                item.addEventListener(
                    "click",
                    () => {

                        openDealer(
                            dealer
                        );

                    }
                );


                suggestions.appendChild(
                    item
                );

            }
        );


    suggestions.style.display =
        "block";

}


/* =========================================================
   HIGHLIGHT SEARCH
========================================================= */

function highlightText(
    text,
    keyword
) {

    const safeText =
        escapeHtml(text);

    if (!keyword) {

        return safeText;

    }


    const words =
        keyword
            .split(/\s+/)
            .filter(Boolean)
            .map(
                word =>
                    escapeRegex(word)
            );


    if (!words.length) {

        return safeText;

    }


    const regex =
        new RegExp(
            `(${words.join("|")})`,
            "gi"
        );


    return safeText.replace(
        regex,
        "<mark>$1</mark>"
    );

}


/* =========================================================
   KEYBOARD NAVIGATION
========================================================= */

let selectedSuggestion = -1;


function handleKeyboard(event) {

    const items =
        suggestions
            ? suggestions.querySelectorAll(
                ".suggestion"
            )
            : [];


    if (!items.length) {

        if (
            event.key === "Enter"
        ) {

            openFirstSearchResult();

        }

        return;

    }


    if (
        event.key === "ArrowDown"
    ) {

        event.preventDefault();

        selectedSuggestion++;

        if (
            selectedSuggestion >=
            items.length
        ) {

            selectedSuggestion = 0;

        }

        updateSuggestionSelection(
            items
        );

    }


    if (
        event.key === "ArrowUp"
    ) {

        event.preventDefault();

        selectedSuggestion--;

        if (
            selectedSuggestion < 0
        ) {

            selectedSuggestion =
                items.length - 1;

        }

        updateSuggestionSelection(
            items
        );

    }


    if (
        event.key === "Enter"
    ) {

        event.preventDefault();

        if (
            selectedSuggestion >= 0 &&
            items[selectedSuggestion]
        ) {

            items[
                selectedSuggestion
            ].click();

        }
        else {

            openFirstSearchResult();

        }

    }


    if (
        event.key === "Escape"
    ) {

        hideSuggestions();

    }

}


function updateSuggestionSelection(
    items
) {

    items.forEach(
        item => {

            item.style.background =
                "";

            item.style.color =
                "";

        }
    );


    const selected =
        items[selectedSuggestion];


    if (selected) {

        selected.style.background =
            "#FCE4EC";

        selected.scrollIntoView({
            block: "nearest"
        });

    }

}


/* =========================================================
   OPEN FIRST SEARCH RESULT
========================================================= */

function openFirstSearchResult() {

    if (
        searchResults.length > 0
    ) {

        openDealer(
            searchResults[0]
        );

    }
    else {

        showToast(
            "❌ Dealer not found"
        );

    }

}


/* =========================================================
   OPEN DEALER
========================================================= */

function openDealer(
    dealer
) {

    if (!dealer) return;


    currentDealer =
        dealer;


    if (searchBox) {

        searchBox.value =
            dealer.party;

    }


    hideSuggestions();


    saveRecentDealer(
        dealer.party
    );


    showDealer(
        dealer
    );

}


/* =========================================================
   SHOW DEALER
========================================================= */

function showDealer(
    dealer
) {

    if (!result) return;


    const products =
        Object.entries(
            dealer.prices || {}
        );


    let html = "";


    html += `
        <div class="party-card">

            <div class="party-title">

                ${escapeHtml(
                    dealer.party
                )}

            </div>

            <div class="dealer-status">

                🟢 Current Dealer

            </div>
    `;


    if (!products.length) {

        html += `

            <div class="empty-products">

                No product prices available.

            </div>

        `;

    }


    products.forEach(
        ([product, price]) => {

            html += `

                <div class="product">

                    <div class="product-name">

                        📦

                        <span>

                            ${escapeHtml(
                                product
                            )}

                        </span>

                    </div>

                    <div class="product-price">

                        ₹ ${formatPrice(price)}

                    </div>

                </div>

            `;

        }
    );


    const favourite =
        isFavourite(
            dealer.party
        );


    html += `

        <div class="button-group">

            <button
                type="button"
                class="btn copy"
                id="copyPriceButton">

                📋 Copy Price

            </button>


            <button
                type="button"
                class="btn whatsapp"
                id="whatsappButton">

                📤 WhatsApp

            </button>


            <button
                type="button"
                class="btn favourite"
                id="favouriteButton">

                ${
                    favourite
                        ? "❤️ Favourite"
                        : "🤍 Favourite"
                }

            </button>

        </div>

    `;


    html += `
        </div>
    `;


    result.innerHTML =
        html;


    const copyButton =
        document.getElementById(
            "copyPriceButton"
        );


    const whatsappButton =
        document.getElementById(
            "whatsappButton"
        );


    const favouriteButton =
        document.getElementById(
            "favouriteButton"
        );


    if (copyButton) {

        copyButton.addEventListener(
            "click",
            copyPriceList
        );

    }


    if (whatsappButton) {

        whatsappButton.addEventListener(
            "click",
            shareWhatsApp
        );

    }


    if (favouriteButton) {

        favouriteButton.addEventListener(
            "click",
            toggleFavourite
        );

    }


    result.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}


/* =========================================================
   COPY PRICE LIST
========================================================= */

async function copyPriceList() {

    if (!currentDealer) {

        showToast(
            "❌ Select a dealer first"
        );

        return;

    }


    const text =
        createPriceMessage(
            currentDealer
        );


    try {

        await navigator.clipboard.writeText(
            text
        );


        showToast(
            "✅ Price list copied"
        );

    }

    catch (error) {

        fallbackCopy(
            text
        );

    }

}


/* =========================================================
   FALLBACK COPY
========================================================= */

function fallbackCopy(
    text
) {

    const textarea =
        document.createElement(
            "textarea"
        );


    textarea.value =
        text;


    textarea.style.position =
        "fixed";

    textarea.style.opacity =
        "0";


    document.body.appendChild(
        textarea
    );


    textarea.select();


    try {

        document.execCommand(
            "copy"
        );

        showToast(
            "✅ Price list copied"
        );

    }

    catch (error) {

        showToast(
            "❌ Unable to copy"
        );

    }


    textarea.remove();

}


/* =========================================================
   CREATE PRICE MESSAGE
========================================================= */

function createPriceMessage(
    dealer
) {

    let text =
        "🫧 MAX BUBBLE STICK\n";

    text +=
        "Dealer Price Manager\n\n";


    text +=
        "Dealer : " +
        dealer.party +
        "\n\n";


    Object.entries(
        dealer.prices || {}
    ).forEach(
        ([product, price]) => {

            text +=
                product +
                " - ₹" +
                formatPrice(price) +
                "\n";

        }
    );


    text +=
        "\nGenerated by MAX BUBBLE STICK";


    return text;

}


/* =========================================================
   WHATSAPP
========================================================= */

function shareWhatsApp() {

    if (!currentDealer) {

        showToast(
            "❌ Select a dealer first"
        );

        return;

    }


    const message =
        createPriceMessage(
            currentDealer
        );


    const url =
        "https://wa.me/?text=" +
        encodeURIComponent(
            message
        );


    window.open(
        url,
        "_blank",
        "noopener,noreferrer"
    );

}


/* =========================================================
   RECENT DEALERS
========================================================= */

function saveRecentDealer(
    dealerName
) {

    if (!dealerName) return;


    recentDealers =
        recentDealers.filter(
            name =>
                name !== dealerName
        );


    recentDealers.unshift(
        dealerName
    );


    if (
        recentDealers.length >
        RECENT_LIMIT
    ) {

        recentDealers =
            recentDealers.slice(
                0,
                RECENT_LIMIT
            );

    }


    saveStorage(
        "maxBubbleRecentDealers",
        recentDealers
    );


    displayRecentDealers();

}


function displayRecentDealers() {

    if (!recentList) return;


    recentList.innerHTML = "";


    if (
        recentDealers.length === 0
    ) {

        recentList.innerHTML =
            "<p>No recent dealers</p>";

        return;

    }


    recentDealers.forEach(
        name => {

            const item =
                document.createElement(
                    "div"
                );


            item.className =
                "recent-item";


            item.textContent =
                "🕒 " + name;


            item.addEventListener(
                "click",
                () => {

                    const dealer =
                        findDealer(
                            name
                        );


                    if (dealer) {

                        openDealer(
                            dealer
                        );

                    }

                }
            );


            recentList.appendChild(
                item
            );

        }
    );

}


/* =========================================================
   FAVOURITES
========================================================= */

function toggleFavourite() {

    if (!currentDealer) {

        return;

    }


    const name =
        currentDealer.party;


    if (
        isFavourite(name)
    ) {

        favouriteDealers =
            favouriteDealers.filter(
                dealerName =>
                    dealerName !== name
            );


        showToast(
            "🤍 Removed from favourites"
        );

    }

    else {

        favouriteDealers.push(
            name
        );


        showToast(
            "❤️ Added to favourites"
        );

    }


    saveStorage(
        "maxBubbleFavouriteDealers",
        favouriteDealers
    );


    showDealer(
        currentDealer
    );

}


/* =========================================================
   CHECK FAVOURITE
========================================================= */

function isFavourite(
    dealerName
) {

    return favouriteDealers.includes(
        dealerName
    );

}


/* =========================================================
   FIND DEALER
========================================================= */

function findDealer(
    name
) {

    return dealers.find(
        dealer =>
            dealer.party === name
    );

}


/* =========================================================
   LOADING STATE
========================================================= */

function setLoading(
    visible,
    message
) {

    if (!loading) return;


    if (visible) {

        loading.style.display =
            "block";


        loading.innerHTML = `

            <div class="loader"></div>

            <p>
                ${escapeHtml(message)}
            </p>

        `;

    }

    else {

        loading.style.display =
            "none";

    }

}


/* =========================================================
   DATABASE READY
========================================================= */

function showDatabaseReady() {

    updateConnectionStatus(true);

    showToast(
        `🟢 Database updated • ${dealers.length} dealers saved offline`
    );

}


/* =========================================================
   OFFLINE DATABASE
========================================================= */

const LOCAL_DATABASE_KEY = "maxBubbleDealerDatabase";
const LOCAL_DATABASE_TIME_KEY = "maxBubbleDealerDatabaseTime";


function saveLocalDealerDatabase(data) {

    try {

        localStorage.setItem(
            LOCAL_DATABASE_KEY,
            JSON.stringify(data)
        );

        localStorage.setItem(
            LOCAL_DATABASE_TIME_KEY,
            new Date().toISOString()
        );

    }

    catch (error) {

        console.warn(
            "Unable to save local dealer database:",
            error
        );

    }

}


function loadLocalDealerDatabase() {

    try {

        const stored =
            localStorage.getItem(
                LOCAL_DATABASE_KEY
            );

        if (!stored) return false;

        const data = JSON.parse(stored);

        if (!Array.isArray(data) || !data.length) {
            return false;
        }

        dealers = normalizeDealers(data);
        searchResults = dealers.slice();

        updateDashboard();

        return dealers.length > 0;

    }

    catch (error) {

        console.warn(
            "Unable to read local dealer database:",
            error
        );

        return false;

    }

}


function getLocalDatabaseTime() {

    try {

        return localStorage.getItem(
            LOCAL_DATABASE_TIME_KEY
        ) || "";

    }

    catch (error) {

        return "";

    }

}


function showOfflineDatabaseReady() {

    updateConnectionStatus(false);

    const savedTime = getLocalDatabaseTime();

    let timeText = "";

    if (savedTime) {

        const date = new Date(savedTime);

        if (!Number.isNaN(date.getTime())) {

            timeText =
                " • Saved " +
                date.toLocaleString("en-IN");

        }

    }

    showToast(
        `🔴 Offline • Using saved rates${timeText}`
    );

}


/* =========================================================
   CONNECTION STATUS
========================================================= */

function updateConnectionStatus(online) {

    const status =
        document.getElementById("connectionStatus");

    if (!status) return;

    const savedTime = getLocalDatabaseTime();

    if (online) {

        status.textContent =
            "🟢 Online • Google Sheets";

        status.className =
            "connection-status online";

    }
    else {

        let text =
            "🔴 Offline • Using saved rates";

        if (savedTime) {

            const date = new Date(savedTime);

            if (!Number.isNaN(date.getTime())) {

                text +=
                    " • " +
                    date.toLocaleString("en-IN");

            }

        }

        status.textContent = text;

        status.className =
            "connection-status offline";

    }

}


/* =========================================================
   DATABASE ERROR
========================================================= */

function showDatabaseError(offline = false) {

    if (!loading) return;

    loading.style.display = "block";

    loading.innerHTML = `

        <div style="
            font-size:42px;
            margin-bottom:10px;
        ">
            ${offline ? "🔴" : "⚠️"}
        </div>

        <h3>
            ${offline
                ? "No saved rate database found"
                : "Unable to load Dealer Database"}
        </h3>

        <p style="
            margin-top:8px;
            font-size:14px;
        ">
            ${offline
                ? "Connect to the internet once to download the rates. After that, this device can search them offline."
                : "Please check your internet connection and try again."}
        </p>

        <button
            type="button"
            class="btn copy"
            style="margin-top:15px;"
            id="retryButton">

            🔄 Retry

        </button>

    `;


    const retry =
        document.getElementById(
            "retryButton"
        );


    if (retry) {

        retry.addEventListener(
            "click",
            loadDealerDatabase
        );

    }

}


/* =========================================================
   HIDE SUGGESTIONS
========================================================= */

function hideSuggestions() {

    selectedSuggestion = -1;


    if (!suggestions) return;


    suggestions.innerHTML = "";

    suggestions.style.display =
        "none";

}


/* =========================================================
   CLEAR RESULT
========================================================= */

function clearResult() {

    if (!result) return;

    result.innerHTML = "";

}


/* =========================================================
   TOAST
========================================================= */

function showToast(
    message
) {

    let toast =
        document.getElementById(
            "appToast"
        );


    if (!toast) {

        toast =
            document.createElement(
                "div"
            );

        toast.id =
            "appToast";

        toast.className =
            "toast";


        document.body.appendChild(
            toast
        );

    }


    toast.textContent =
        message;


    toast.classList.add(
        "show"
    );


    clearTimeout(
        toast._timer
    );


    toast._timer =
        setTimeout(
            () => {

                toast.classList.remove(
                    "show"
                );

            },
            2500
        );

}


/* =========================================================
   LOCAL STORAGE
========================================================= */

function loadStorage(
    key,
    defaultValue
) {

    try {

        const stored =
            localStorage.getItem(
                key
            );


        if (!stored) {

            return defaultValue;

        }


        const parsed =
            JSON.parse(
                stored
            );


        return parsed;

    }

    catch (error) {

        console.warn(
            "Storage read error:",
            error
        );


        return defaultValue;

    }

}


function saveStorage(
    key,
    value
) {

    try {

        localStorage.setItem(
            key,
            JSON.stringify(value)
        );

    }

    catch (error) {

        console.warn(
            "Storage write error:",
            error
        );

    }

}


/* =========================================================
   FORMAT PRICE
========================================================= */

function formatPrice(
    price
) {

    if (
        price === null ||
        price === undefined ||
        price === ""
    ) {

        return "0";

    }


    const number =
        Number(price);


    if (
        Number.isFinite(number)
    ) {

        return number.toLocaleString(
            "en-IN"
        );

    }


    return String(price);

}


/* =========================================================
   ESCAPE HTML
========================================================= */

function escapeHtml(
    value
) {

    return String(value)
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );

}


/* =========================================================
   ESCAPE REGEX
========================================================= */

function escapeRegex(
    value
) {

    return String(value).replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );

}


/* =========================================================
   ONLINE / OFFLINE STATUS
========================================================= */

window.addEventListener(
    "online",
    () => {

        updateConnectionStatus(true);

        showToast(
            "🟢 Internet restored • Updating rates..."
        );

        loadDealerDatabase();

    }
);


window.addEventListener(
    "offline",
    () => {

        updateConnectionStatus(false);

        if (dealers.length) {

            showToast(
                "🔴 Offline • Saved rates are available"
            );

        }
        else {

            loadDealerDatabase();

        }

    }
);


/* =========================================================
   SERVICE WORKER REGISTRATION
========================================================= */

if (
    "serviceWorker" in navigator
) {

    window.addEventListener(
        "load",
        () => {

            navigator.serviceWorker
                .register(
                    "./service-worker.js"
                )
                .then(
                    registration => {

                        console.log(
                            "Service Worker registered:",
                            registration.scope
                        );

                    }
                )
                .catch(
                    error => {

                        console.warn(
                            "Service Worker registration failed:",
                            error
                        );

                    }
                );

        }
    );

}


/* =========================================================
   PWA INSTALL SUPPORT
========================================================= */

let deferredInstallPrompt =
    null;


window.addEventListener(
    "beforeinstallprompt",
    event => {

        event.preventDefault();

        deferredInstallPrompt =
            event;

        createInstallButton();

    }
);


function createInstallButton() {

    if (
        document.getElementById(
            "installAppButton"
        )
    ) {

        return;

    }


    const button =
        document.createElement(
            "button"
        );


    button.id =
        "installAppButton";


    button.className =
        "btn copy";


    button.textContent =
        "📱 Install App";


    button.style.margin =
        "15px auto";


    button.style.display =
        "block";


    button.addEventListener(
        "click",
        installApplication
    );


    const footer =
        document.querySelector(
            "footer"
        );


    if (footer) {

        footer.prepend(
            button
        );

    }

}


async function installApplication() {

    if (!deferredInstallPrompt) {

        showToast(
            "ℹ️ App installation is not available yet"
        );

        return;

    }


    deferredInstallPrompt.prompt();


    const choice =
        await deferredInstallPrompt
            .userChoice;


    console.log(
        "Install choice:",
        choice.outcome
    );


    deferredInstallPrompt =
        null;


    const button =
        document.getElementById(
            "installAppButton"
        );


    if (button) {

        button.remove();

    }

}


/* =========================================================
   APP INSTALLED
========================================================= */

window.addEventListener(
    "appinstalled",
    () => {

        showToast(
            "🎉 MAX BUBBLE STICK installed"
        );

    }
);


/* =========================================================
   REFRESH DATABASE EVERY 10 MINUTES
========================================================= */

setInterval(
    () => {

        if (
            navigator.onLine
        ) {

            loadDealerDatabase();

        }

    },
    10 * 60 * 1000
);


/* =========================================================
   DEBUG INFORMATION
========================================================= */

console.log(
    "🫧 MAX BUBBLE STICK Dealer Price Manager V4"
);

console.log(
    "API:",
    API_URL
);
