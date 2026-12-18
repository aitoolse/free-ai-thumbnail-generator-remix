import React from 'react';
import { PORTAL_HOME_URL } from '../constants';

const Footer: React.FC = () => {
  return (
    <footer className="bg-white dark:bg-slate-950 py-8 border-t border-slate-100 dark:border-slate-800 mt-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-slate-600 dark:text-slate-400 text-sm font-medium">
          Free AI Thumbnail Generator — No sign-up required.
        </p>
        <p className="text-slate-400 dark:text-slate-500 text-sm font-medium">
          Part of{' '}
          <a
            href={PORTAL_HOME_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand hover:underline font-semibold"
          >
            Ai ToolsE
          </a>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
