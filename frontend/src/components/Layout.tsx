import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';

/**
 * Day-one shared shell: pill header on top, routed page in the 1240px
 * container, dark footer below. Keeps each page focused on its own content.
 */
export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-container flex-1 px-gutter-md sm:px-gutter-lg">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
