'use client';
import * as React from 'react';
import { useApi } from '@lending/api-client';
import { Card, PageHeader, Select } from '@lending/ui';
import { NotificationList } from '@/components/portal/NotificationList';

export default function Notifications() {
  const [filter, setFilter] = React.useState('all');
  const n = useApi<any[]>(`/me/notifications?take=100&filter=${filter}`, [filter]);
  return (<><PageHeader title="Notifications" subtitle="Read, keep or delete your notifications." actions={<Select className="w-40" value={filter} onChange={(e) => setFilter(e.target.value)} options={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread' }, { value: 'read', label: 'Read' }]} />} />
    <Card padded={false}><NotificationList items={n.data} reload={n.reload} /></Card></>);
}