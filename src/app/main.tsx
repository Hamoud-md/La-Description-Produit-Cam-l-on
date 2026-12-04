import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StandaloneApp } from './StandaloneApp';
import { products } from './core/catalog';
import './styles/fonts';
import './styles/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');
createRoot(root).render(
  <StrictMode>
    <StandaloneApp products={products} />
  </StrictMode>,
);
