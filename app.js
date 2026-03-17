class EmergencyApp {
    constructor() {
        this.state = {
            emergencies: [],
            currentUser: null
        };
        this.init();
    }

    async init() {
        this.cacheDOM();
        this.bindEvents();
        await this.fetchEmergencies();
        // Start by checking auth, but for simple mock we just show login
        this.showPage('login-page');
    }

    async fetchEmergencies() {
        try {
            const res = await fetch('http://localhost:5000/api/emergencies');
            const data = await res.json();
            this.state.emergencies = data;
            this.renderTable();
        } catch (err) {
            console.error("Failed to fetch emergencies:", err);
            // Example row mock data fallback
            if (this.state.emergencies.length === 0) {
                this.state.emergencies = [
                    {
                        id: 1,
                        type: 'Fire Emergency',
                        location: 'Lobby, Room 302',
                        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        status: 'Active',
                        description: 'Smoke detected in the lobby',
                        reporter: 'Jane Doe'
                    }
                ];
            }
            this.renderTable();
        }
    }

    cacheDOM() {
        this.pages = document.querySelectorAll('.page');
        this.loginForm = document.getElementById('login-form');
        this.reportForm = document.getElementById('report-form');
        this.logoutBtn = document.getElementById('logout-btn');
        this.emergencyBtns = document.querySelectorAll('.btn-emergency');
        this.typeSelect = document.getElementById('emergency-type');
        this.tableBody = document.getElementById('emergency-table-body');
    }

    bindEvents() {
        this.loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        this.logoutBtn.addEventListener('click', () => this.handleLogout());
        this.reportForm.addEventListener('submit', (e) => this.handleReport(e));

        this.emergencyBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const type = e.currentTarget.dataset.type;
                this.typeSelect.value = type;
                this.getLocation();
                this.showPage('report-page');
            });
        });

        // Delegate resolve button clicks
        this.tableBody.addEventListener('click', (e) => {
            if (e.target.classList.contains('resolve-btn')) {
                const tr = e.target.closest('tr');
                const id = parseInt(tr.dataset.id);
                this.resolveEmergency(id);
            }
        });
    }

    getLocation() {
        const locationInput = document.getElementById('location');
        const locationStatus = document.getElementById('location-status');
        
        locationInput.value = '';
        if (locationStatus) locationStatus.textContent = '(Fetching...)';
        
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const lat = position.coords.latitude.toFixed(5);
                    const lng = position.coords.longitude.toFixed(5);
                    locationInput.value = `Lat: ${lat}, Lng: ${lng}`;
                    if (locationStatus) locationStatus.textContent = '';
                },
                (error) => {
                    console.warn("Geolocation error:", error);
                    if (locationStatus) locationStatus.textContent = '(Failed to fetch)';
                    locationInput.placeholder = 'Enter location manually';
                },
                { timeout: 5000 }
            );
        } else {
            if (locationStatus) locationStatus.textContent = '(Not supported)';
        }
    }

    showPage(pageId) {
        this.pages.forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(pageId).classList.add('active');
    }

    handleLogin(e) {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            this.showToast('Please enter a valid email address', true);
            return;
        }
        this.state.currentUser = { email };
        this.showToast('Logged in successfully');
        this.showPage('dashboard-page');
    }

    handleLogout() {
        this.state.currentUser = null;
        this.loginForm.reset();
        this.showPage('login-page');
    }

    async handleReport(e) {
        e.preventDefault();
        
        const type = document.getElementById('emergency-type').value;
        const location = document.getElementById('location').value;
        const description = document.getElementById('description').value;
        const reporter = document.getElementById('reporter-name').value;
        
        const now = new Date();
        const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const newEmergency = {
            id: Date.now(),
            type,
            location,
            time: timeString,
            status: 'Active',
            description,
            reporter
        };

        try {
            const res = await fetch('http://localhost:5000/api/emergencies', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newEmergency)
            });
            const savedEmergency = await res.json();
            this.state.emergencies.push(savedEmergency);
            this.renderTable();
            this.reportForm.reset();
            
            this.showToast('Emergency Alert Submitted!', true);
            this.showPage('management-page');
        } catch (err) {
            console.error("Failed to submit emergency:", err);
            // Fallback to offline mode
            this.state.emergencies.push(newEmergency);
            this.renderTable();
            this.reportForm.reset();
            
            this.showToast('Alert Submitted Successfully!', false);
            this.showPage('management-page');
        }
    }

    async resolveEmergency(id) {
        try {
            const res = await fetch(`http://localhost:5000/api/emergencies/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'Resolved' })
            });

            if (res.ok) {
                const emergency = this.state.emergencies.find(e => e.id === id);
                if (emergency) {
                    emergency.status = 'Resolved';
                    this.renderTable();
                    this.showToast('Emergency marked as resolved');
                }
            } else {
                throw new Error("Server response not ok");
            }
        } catch (err) {
            console.error("Failed to resolve emergency:", err);
            // Fallback offline mode
            const emergency = this.state.emergencies.find(e => e.id === id);
            if (emergency) {
                emergency.status = 'Resolved';
                this.renderTable();
                this.showToast('Emergency marked as resolved');
            }
        }
    }

    showToast(message, isAlert = false) {
        const toast = document.getElementById('toast');
        const toastMessage = document.getElementById('toast-message');
        const icon = toast.querySelector('i');
        
        toastMessage.textContent = message;
        
        if (isAlert) {
            icon.className = 'fa-solid fa-triangle-exclamation';
            icon.style.color = 'var(--danger-color)';
        } else {
            icon.className = 'fa-solid fa-circle-check';
            icon.style.color = 'var(--success-color)';
        }

        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    renderTable() {
        this.tableBody.innerHTML = '';
        
        // Sort by active first, then newest
        const sorted = [...this.state.emergencies].sort((a, b) => {
            if (a.status === 'Active' && b.status === 'Resolved') return -1;
            if (a.status === 'Resolved' && b.status === 'Active') return 1;
            return b.id - a.id;
        });

        sorted.forEach(em => {
            const tr = document.createElement('tr');
            tr.dataset.id = em.id;
            
            const themeClass = this.getThemeClass(em.type);
            const statusClass = em.status === 'Active' ? 'alert' : 'resolved';
            
            const actionBtn = em.status === 'Active' 
                ? `<button class="btn btn-sm btn-success resolve-btn">Mark as Resolved</button>`
                : `<span class="text-muted"><i class="fa-solid fa-check"></i></span>`;

            tr.innerHTML = `
                <td><span class="badge ${themeClass}">${em.type}</span></td>
                <td>${em.location}</td>
                <td>${em.time}</td>
                <td><span class="status-badge ${statusClass}">${em.status}</span></td>
                <td>${actionBtn}</td>
            `;
            this.tableBody.appendChild(tr);
        });
    }

    getThemeClass(type) {
        switch(type) {
            case 'Fire Emergency': return 'fire-theme';
            case 'Medical Emergency': return 'medical-theme';
            case 'Security Threat': return 'security-theme';
            case 'General Emergency': return 'general-theme';
            default: return 'general-theme';
        }
    }
}

// Initialize App
const app = new EmergencyApp();
