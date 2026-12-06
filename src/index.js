import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App'; // <--- Вот здесь подключается ваш App.jsx

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);