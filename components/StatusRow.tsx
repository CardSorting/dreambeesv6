import React from 'react';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface StatusRowProps {
    icon: any;
    label: string;
    status: 'idle' | 'loading' | 'success' | 'error';
}

const StatusRow: React.FC<StatusRowProps> = ({ icon: Icon, label, status }) => (
    <div className="bg-slate-900 border border-slate-800 p-4 rounded flex items-center justify-between w-full">
        <div className="flex items-center gap-4 text-slate-300">
            <Icon className="w-5 h-5 text-indigo-400" />
            <span className="font-medium">{label}</span>
        </div>
        {status === 'loading' && <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />}
        {status === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
        {status === 'error' && <AlertCircle className="w-5 h-5 text-red-500" />}
        {status === 'idle' && <div className="w-2 h-2 bg-slate-700 rounded-full" />}
    </div>
);

export default StatusRow;
