// --- Global Configuration and State ---
const DATA_URLS = {
    community: 'data/community.json',
    events: 'data/events.json',
    gallery: 'data/gallery.json'
    // Removed leadership: 'data/leadership.json'
};

let activeDropdownId = null; // For desktop navigation dropdown
let allCommunityData = []; // Global variable to store fetched member data
let currentCommunityPage = 1;
const MEMBERS_PER_PAGE = 8; // Number of members to show initially and load more
let countdownInterval;
let galleryScrollInterval;


// --- UI/UX & MODAL FUNCTIONS ---

function toggleDropdown(menuId, event) {
    event.stopPropagation();
    const menu = document.getElementById(menuId);
    const icon = document.getElementById('dropdown-icon');
    
    if (activeDropdownId && activeDropdownId !== menuId) {
        closeActiveDropdown();
    }

    menu.classList.toggle('dropdown-hidden');
    icon.classList.toggle('rotate-180');
    
    if (!menu.classList.contains('dropdown-hidden')) {
        activeDropdownId = menuId;
    } else {
        activeDropdownId = null;
    }
}

function closeActiveDropdown() {
    if (activeDropdownId) {
        document.getElementById(activeDropdownId).classList.add('dropdown-hidden');
        document.getElementById('dropdown-icon').classList.remove('rotate-180');
        activeDropdownId = null;
    }
}

document.addEventListener('click', function(event) {
    const dropdownContainer = document.getElementById('community-dropdown');
    if (dropdownContainer && !dropdownContainer.contains(event.target)) {
        closeActiveDropdown();
    }
});

function toggleMobileMenu() {
    const mobileMenu = document.getElementById('mobile-menu');
    const openIcon = document.getElementById('menu-icon-open');
    const closeIcon = document.getElementById('menu-icon-close');
    mobileMenu.classList.toggle('hidden');
    openIcon.classList.toggle('hidden');
    closeIcon.classList.toggle('hidden');
}

function closeMobileMenu() {
    document.getElementById('mobile-menu').classList.add('hidden');
    document.getElementById('menu-icon-open').classList.remove('hidden');
    document.getElementById('menu-icon-close').classList.add('hidden');
    closeActiveDropdown(); 
    closeMobileCommunityDropdown();
}

function toggleMobileCommunityDropdown() {
    const menu = document.getElementById('mobile-community-menu');
    const icon = document.getElementById('mobile-dropdown-icon');
    menu.classList.toggle('hidden');
    icon.classList.toggle('rotate-180');
}

function closeMobileCommunityDropdown() {
    const menu = document.getElementById('mobile-community-menu');
    const icon = document.getElementById('mobile-dropdown-icon');
    menu.classList.add('hidden');
    icon.classList.remove('rotate-180');
}

function openBankDetailsModal() {
    document.getElementById('bank-details-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeBankDetailsModal() {
    document.getElementById('bank-details-modal').classList.add('hidden');
    document.body.style.overflow = '';
}

function copyToClipboard(elementId, button) {
    const textToCopy = document.getElementById(elementId).innerText.trim().replace(/\s/g, '');
    navigator.clipboard.writeText(textToCopy).then(() => {
        const originalText = button.textContent;
        button.textContent = 'Copied!';
        setTimeout(() => {
            button.textContent = originalText;
        }, 1500);
    }).catch(err => {
        console.error('Could not copy text: ', err);
    });
}

// --- DATA FETCHING AND MAIN INITIALIZATION ---

/**
 * Main function to fetch all required data and render the page sections.
 */
async function fetchAndRenderAllData() {
    try {
        // Fetch community data first, as leadership depends on it
        const [communityResponse, eventsResponse, galleryResponse] = await Promise.all([
            fetch(DATA_URLS.community).then(res => res.json()),
            fetch(DATA_URLS.events).then(res => res.json()),
            fetch(DATA_URLS.gallery).then(res => res.json()),
        ]);

        // 1. Store and Render Community
        allCommunityData = communityResponse;
        filterCommunity(); // Initial render uses 'All' filter
        updateStatistics(allCommunityData); // Statistics uses the base data

        // 2. Render Leadership (Now uses allCommunityData)
        renderLeadership(allCommunityData);

        // 3. Render Events and Countdown
        renderEvents(eventsResponse);

        // 4. Render Gallery
        renderGallery(galleryResponse);

    } catch (error) {
        console.error("Error fetching data:", error);
        // Fallback for UI if data fails to load
        document.getElementById('community-list').innerHTML = '<p class="col-span-full text-center text-red-500 py-8">Failed to load community data. Check console for details.</p>';
        document.getElementById('leadership-list').innerHTML = '<p class="col-span-full text-center text-red-500 py-8">Failed to load leadership data.</p>';
        document.getElementById('event-list-placeholder').textContent = 'Failed to load event schedule.';
    }
}

// --- CORE LOGIC: GRADUATION PROCESSING ---

/**
 * Checks if a member should be marked as 'Alumni' based on a past graduation year.
 * This is a client-side *display* change, not a permanent database change.
 * @param {Object} member - The member object from community data.
 * @returns {Object} A new member object with the potentially updated status.
 */
function processGraduationStatus(member) {
    // Create a copy to avoid modifying the original data source (allCommunityData)
    const processedMember = { ...member }; 
    
    const currentYear = new Date().getFullYear();
    const isStudentStatus = ['Undergraduate', 'Graduate', 'Final Year'].includes(member.status);

    // Graduation rule: If they have a graduationYear in the past AND are currently a student status, make them Alumni.
    if (isStudentStatus && member.graduationYear && member.graduationYear < currentYear) {
        processedMember.status = 'Alumni';
    }
    
    return processedMember;
}

// --- RENDERING & LOGIC FUNCTIONS ---

/**
 * Renders a slice of the given members list based on pagination state.
 */
function renderCommunityList(data) {
    const listContainer = document.getElementById('community-list');
    listContainer.innerHTML = '';
    
    // Sort by name for consistent display
    data.sort((a, b) => a.name.localeCompare(b.name));

    // Determine slice to show for pagination/initial load
    const membersToShow = data.slice(0, currentCommunityPage * MEMBERS_PER_PAGE);

    if (membersToShow.length === 0) {
        listContainer.innerHTML = '<p class="col-span-full text-center text-lg text-text-muted py-8">No members found matching the criteria.</p>';
    } else {
        membersToShow.forEach(member => {
            // Apply dynamic graduation status before rendering
            const displayMember = processGraduationStatus(member);
            
            // New: HTML for the profile image, using a placeholder if none is provided
            const imageHtml = displayMember.imageUrl 
                ? `<img src="${displayMember.imageUrl}" alt="${displayMember.name}" class="w-12 h-12 rounded-full object-cover mr-4 border-2 border-primary-blue">` 
                : `<div class="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-primary-blue text-xl font-bold mr-4 border-2 border-gold">${displayMember.name.charAt(0)}</div>`;


            const html = `
                <div class="card p-4 border-l-4 border-gold border-r-4 shadow-md hover:shadow-xl transition duration-300 cursor-pointer flex items-center" onclick="showMemberModal('${displayMember.id || displayMember.name}')">
                    ${imageHtml}
                    <div>
                        <p class="font-bold text-primary-blue">${displayMember.name}</p>
                        <p class="text-sm text-text-muted">${displayMember.status} - ${displayMember.major}</p>
                    </div>
                </div>
            `;
            listContainer.insertAdjacentHTML('beforeend', html);
        });
    }
    
    // Manage the "View More" button visibility and text
    const toggleContainer = document.getElementById('community-toggle-container');
    const toggleButton = document.getElementById('community-toggle-btn');
    
    if (data.length > membersToShow.length) {
        toggleButton.textContent = 'View More';
        toggleContainer.classList.remove('hidden');
    } else if (data.length > 0) {
        toggleButton.textContent = `Showing All ${data.length} Members`;
        toggleContainer.classList.remove('hidden');
    } else {
        toggleContainer.classList.add('hidden');
    }
}

/**
 * Handles search and filter input, updates the list, and resets page to 1.
 */
function filterCommunity() {
    const searchTerm = document.getElementById('community-search').value.toLowerCase();
    const filter = document.getElementById('community-filter').value;
    
    let filteredData = allCommunityData
        .map(processGraduationStatus) // Apply dynamic graduation logic to *all* members first
        .filter(member => {
            const memberStatus = member.status || 'Undergraduate'; // Use the (potentially updated) status
            const matchesSearch = member.name.toLowerCase().includes(searchTerm) || member.major.toLowerCase().includes(searchTerm);
            const matchesFilter = filter === 'All' || filter === memberStatus;
            return matchesSearch && matchesFilter;
        });

    currentCommunityPage = 1; // Reset pagination on new filter/search
    renderCommunityList(filteredData);
}

/**
 * Loads the next page of community members.
 */
function toggleCommunityView() {
    // Re-filter the current state before loading more
    const searchTerm = document.getElementById('community-search').value.toLowerCase();
    const filter = document.getElementById('community-filter').value;
    
    let filteredData = allCommunityData
        .map(processGraduationStatus) // Apply dynamic graduation logic to *all* members first
        .filter(member => {
            const memberStatus = member.status || 'Undergraduate';
            const matchesSearch = member.name.toLowerCase().includes(searchTerm) || member.major.toLowerCase().includes(searchTerm);
            const matchesFilter = filter === 'All' || filter === memberStatus;
            return matchesSearch && matchesFilter;
        });

    currentCommunityPage++;
    renderCommunityList(filteredData);
}

/**
 * Sets the filter value and triggers a community list update.
 */
function handleCommunityFilter(filterValue) {
    document.getElementById('community-filter').value = filterValue;
    filterCommunity();
}

/**
 * Renders the leadership team by filtering members from allCommunityData.
 * It looks for a property named 'leadershipTitle' on the member object.
 * * @param {Array<Object>} communityData - The full list of community members.
 */
function renderLeadership(communityData) {
    const listContainer = document.getElementById('leadership-list');
    listContainer.innerHTML = '';
    
    // Filter the community data for members that have a 'leadershipTitle' property
    const leadershipData = communityData.filter(member => member.leadershipTitle);

    if (leadershipData.length === 0) {
        listContainer.innerHTML = '<p class="col-span-full text-center text-lg text-text-muted py-8">Leadership team list is currently being updated.</p>';
        return;
    }

    leadershipData.forEach(member => {
        
        // New: HTML for the profile image, centered for the leadership card
        const imageHtml = member.imageUrl 
            ? `<img src="${member.imageUrl}" alt="${member.name}" class="w-20 h-20 rounded-full object-cover mx-auto mb-3 border-4 border-gold shadow-md">` 
            : `<div class="w-20 h-20 rounded-full bg-gray-200 flex items-center justify-center text-primary-blue text-2xl font-bold mx-auto mb-3 border-4 border-gold">${member.name.charAt(0)}</div>`;

        const html = `
            <div class="card p-4 text-center border-t-4 border-primary-blue shadow-md hover:shadow-xl transition duration-300">
                ${imageHtml}
                <p class="font-bold text-primary-blue">${member.name}</p>
                <p class="text-sm text-gold">${member.leadershipTitle}</p>
                ${member.email ? `<a href="mailto:${member.email}" class="text-xs text-text-muted hover:text-primary-blue mt-1 block">${member.email}</a>` : ''}
            </div>
        `;
        listContainer.insertAdjacentHTML('beforeend', html);
    });
}

/**
 * Calculates and updates the statistics based on the full community data.
 */
function updateStatistics(data) {
    // Process data to count alumni correctly based on graduation logic
    const processedData = data.map(processGraduationStatus);

    const totalMembers = processedData.length;
    const majors = new Set(processedData.map(m => m.major));
    const alumniCount = processedData.filter(m => m.status === 'Alumni').length;
    
    // We assume 'Annual Events' is a fixed goal or from events.json, but for this stat update, we'll calculate based on the current mock data.
    // If the events data was accessible here, we'd use that length. Using a static value for now.
    const annualEvents = 4; // Placeholder or read from another source

    document.querySelector('[data-stat="totalMembers"]').textContent = totalMembers;
    document.querySelector('[data-stat="majorCount"]').textContent = majors.size;
    document.querySelector('[data-stat="annualEvents"]').textContent = annualEvents;
    document.querySelector('[data-stat="alumni"]').textContent = alumniCount;
}

/**
 * Renders the events list and sets up the countdown timer for the next event.
 */
function renderEvents(eventsData) {
    const listContainer = document.getElementById('event-list-container');
    listContainer.innerHTML = '';
    document.getElementById('event-list-placeholder').classList.add('hidden');

    const sortedEvents = eventsData.sort((a, b) => new Date(a.date) - new Date(b.date));
    const nextEvent = sortedEvents.find(event => new Date(event.date).getTime() > Date.now());

    if (nextEvent) {
        setupCountdown(nextEvent);
    } else {
        document.getElementById('next-event-countdown-banner').classList.add('hidden');
    }
    
    if (sortedEvents.length === 0) {
        document.getElementById('event-list-placeholder').classList.remove('hidden');
        document.getElementById('event-list-placeholder').textContent = 'No upcoming events scheduled at this time.';
        return;
    }

    sortedEvents.forEach(event => {
        const dateObj = new Date(event.date);
        const dateString = dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        
        const isUpcoming = new Date(event.date).getTime() > Date.now();
        const borderClass = isUpcoming ? 'border-gold' : 'border-gray-500 opacity-70';

        const html = `
            <div class="card p-6 border-l-8 ${borderClass} shadow-lg">
                <h4 class="text-xl font-bold text-primary-blue">${event.title} ${isUpcoming ? '<span class="text-xs text-gold">(Upcoming)</span>' : '<span class="text-xs text-gray-500">(Past)</span>'}</h4>
                <p class="text-sm text-text-muted mt-2"><i class="far fa-calendar-alt mr-2"></i>Date: <span class="font-semibold">${dateString}</span></p>
                <p class="text-sm text-text-muted"><i class="fas fa-map-marker-alt mr-2"></i>Venue: ${event.venue}</p>
                <p class="text-sm mt-3">${event.description}</p>
            </div>
        `;
        listContainer.insertAdjacentHTML('beforeend', html);
    });
}

/**
 * Sets up and starts the countdown timer.
 */
function setupCountdown(event) {
    document.getElementById('next-event-countdown-banner').classList.remove('hidden');
    document.getElementById('countdown-event-title').textContent = event.title;
    
    if (countdownInterval) clearInterval(countdownInterval);

    const eventTime = new Date(event.date).getTime();

    countdownInterval = setInterval(() => {
        const now = new Date().getTime();
        const distance = eventTime - now;

        if (distance < 0) {
            clearInterval(countdownInterval);
            document.getElementById('next-event-countdown-banner').innerHTML = '<p class="text-3xl font-bold text-white">The event is happening now!</p>';
            return;
        }

        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);

        document.getElementById('days').textContent = days.toString().padStart(2, '0');
        document.getElementById('hours').textContent = hours.toString().padStart(2, '0');
        document.getElementById('minutes').textContent = minutes.toString().padStart(2, '0');
        document.getElementById('seconds').textContent = seconds.toString().padStart(2, '0');
    }, 1000);
}

/**
 * Renders the gallery images and sets up automatic and manual scrolling.
 */
function renderGallery(galleryData) {
    const listContainer = document.getElementById('gallery-list');
    listContainer.innerHTML = '';
    
    if (galleryData.length === 0) {
         listContainer.innerHTML = '<p class="col-span-full text-center text-lg text-text-muted py-8">No gallery images available yet.</p>';
         return;
    }
    
    // Clear existing interval before rendering new content
    if (galleryScrollInterval) clearInterval(galleryScrollInterval);

    galleryData.forEach(image => {
        const html = `
            <div class="snap-center flex-shrink-0 w-full sm:w-80 md:w-96 mr-4 relative">
                <img src="${image.url}" alt="${image.caption}" class="w-full h-80 object-cover rounded-lg shadow-xl">
                <div class="absolute bottom-0 w-full bg-black bg-opacity-50 text-white p-2 rounded-b-lg text-sm text-center">${image.caption}</div>
            </div>
        `;
        listContainer.insertAdjacentHTML('beforeend', html);
    });

    // Setup Automatic Scrolling
    let scrollIndex = 0;
    const items = listContainer.children;
    
    galleryScrollInterval = setInterval(() => {
        if (items.length > 0) {
            scrollIndex = (scrollIndex + 1) % items.length;
            
            // If it's the last item, reset after scrolling
            if (scrollIndex === 0) {
                // Scroll to the last item first
                listContainer.scrollTo({
                    left: items[items.length - 1].offsetLeft,
                    behavior: 'smooth'
                });
                
                // Then jump to the start
                setTimeout(() => {
                    listContainer.scrollTo({ left: 0, behavior: 'instant' });
                    scrollIndex = 0; // Reset index back to 0
                }, 3000); // 3 seconds pause at the end
            } else {
                // Scroll smoothly to the next item
                listContainer.scrollTo({
                    left: items[scrollIndex].offsetLeft,
                    behavior: 'smooth'
                });
            }
        }
    }, 3000); // Change/scroll every 3 seconds
}

// Dummy modal function (for demonstration)
function showMemberModal(id) {
    // In a real application, you'd fetch/display full member details here.
    alert(`Displaying details for member ID/Name: ${id}`);
}


// --- THEME & UTILITY FUNCTIONS (Retained) ---

function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.classList.add(savedTheme === 'dark' ? 'dark' : 'light');
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    const newTheme = isDark ? 'dark' : 'light';
    localStorage.setItem('theme', newTheme);
    document.documentElement.classList.remove(isDark ? 'light' : 'dark');
    document.documentElement.classList.add(newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const iconClass = theme === 'dark' ? 'fa-sun' : 'fa-moon';
    const desktopIcon = document.getElementById('theme-icon-desktop');
    const mobileIcon = document.getElementById('theme-icon-mobile');
    
    if (desktopIcon) desktopIcon.className = `fas ${iconClass} text-lg`;
    if (mobileIcon) mobileIcon.className = `fas ${iconClass} text-xl`;
}

// Set current year in footer
document.addEventListener('DOMContentLoaded', function() {
    const yearElement = document.getElementById('current-year');
    if (yearElement) yearElement.textContent = new Date().getFullYear();
    
    // Scroll listener for header shadow/color change
    const header = document.querySelector('.fixed-header');
    if (header) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        });
    }
    
    // Initialize theme and fetch data on page load
    initializeTheme();
    fetchAndRenderAllData();
});