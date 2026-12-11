import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Providers } from './context/Providers.jsx';
import App from './App.jsx';
import '@fontsource-variable/inter';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><MotionConfig reducedMotion="user"><Providers><App /></Providers></MotionConfig></BrowserRouter></React.StrictMode>,
);
