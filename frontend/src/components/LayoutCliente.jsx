import { Outlet } from 'react-router-dom';
import NavbarCliente from './NavbarCliente';
import Chatbot from './Chatbot';

export default function LayoutCliente() {
  return (
    <>
      <NavbarCliente />
      <main className="container" style={{ padding: '1.5rem 1rem 6rem', maxWidth: 900 }}>
        <Outlet />
      </main>
      <Chatbot />
    </>
  );
}
