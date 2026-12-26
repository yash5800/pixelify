import type { Metadata } from 'next';
import ProjectsHub from '@/components/ProjectsHub';

export const metadata: Metadata = {
  title: 'Your projects | Pixelify Studio',
  description: 'Organize, rename, duplicate, star, and manage your saved Pixelify designs and folders.',
  robots: { index: false, follow: false },
};

export default function ProjectsPage() {
  return <ProjectsHub />;
}
