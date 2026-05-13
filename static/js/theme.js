/**
 * theme.js — Theme toggle & global UI enhancements
 */
document.addEventListener('DOMContentLoaded', () => {
    const themeToggleBtn = document.getElementById('themeToggle');
    if (!themeToggleBtn) return;
  
    // Check local storage or system preference
    const currentTheme = localStorage.getItem('theme') || 
      (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
      
    document.documentElement.setAttribute('data-theme', currentTheme);
    updateButtonText(currentTheme);
  
    themeToggleBtn.addEventListener('click', () => {
      let theme = document.documentElement.getAttribute('data-theme');
      let newTheme = theme === 'dark' ? 'light' : 'dark';
      
      document.documentElement.setAttribute('data-theme', newTheme);
      localStorage.setItem('theme', newTheme);
      updateButtonText(newTheme);
      
      // If Chart.js is on the page, force a reload to update axes colors
      if (typeof Chart !== 'undefined') {
          setTimeout(() => location.reload(), 150);
      }
    });
  
    function updateButtonText(theme) {
        if(theme === 'dark') {
            themeToggleBtn.innerHTML = '☀️ Light Mode';
        } else {
            themeToggleBtn.innerHTML = '🌙 Dark Mode';
        }
    }
  });
