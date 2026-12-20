import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Hopemo AI | English assessment', description: 'A friendly English communication assessment with Ajay Sir.' };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
