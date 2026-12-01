import React from 'react';
import { notFound } from 'next/navigation';
import { getWorkflowById } from '@/lib/serverStore';
import { WebEditor } from './WebEditor';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workflow = await getWorkflowById(id);
  if (!workflow) {
    return { title: 'Edit Panduan - Tidak Ditemukan' };
  }
  return {
    title: `Edit: ${workflow.title} - StepFlow Studio`
  };
}

export default async function EditGuidePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workflow = await getWorkflowById(id);

  if (!workflow) {
    notFound();
  }

  return <WebEditor initialWorkflow={workflow} />;
}

