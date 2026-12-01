import React from 'react';
import { notFound } from 'next/navigation';
import { getWorkflowById } from '@/lib/serverStore';
import { GuideViewer } from './GuideViewer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workflow = await getWorkflowById(id);
  if (!workflow) {
    return { title: 'Panduan Tidak Ditemukan - StepFlow' };
  }
  return {
    title: `${workflow.title} - StepFlow Tutorial`,
    description: workflow.description || 'Panduan langkah demi langkah interaktif.'
  };
}

export default async function GuidePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workflow = await getWorkflowById(id);

  if (!workflow) {
    notFound();
  }

  return <GuideViewer workflow={workflow} />;
}

