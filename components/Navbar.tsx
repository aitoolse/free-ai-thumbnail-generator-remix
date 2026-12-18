import React, { useState } from 'react';
import { Sun, Moon } from 'lucide-react';
import { PORTAL_HOME_URL, PORTAL_LOGO_URL } from '../constants';

const Navbar: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(
    document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  );

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.theme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.theme = 'light';
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <div className="flex items-center gap-4">
            <a
              href={PORTAL_HOME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-shrink-0 flex items-center"
              aria-label="Ai ToolsE"
            >
              <img
                src={PORTAL_LOGO_URL}
                alt="Ai ToolsE"
                className="h-11 w-auto object-contain"
              />
            </a>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline-block text-sm font-heading font-bold text-slate-800">
              Free AI Thumbnail Generator
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
