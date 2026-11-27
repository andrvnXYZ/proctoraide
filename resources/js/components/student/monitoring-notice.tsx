import { ShieldAlert } from 'lucide-react';

/**
 * The monitoring notice shown before a student enters an examination room.
 *
 * The last line states what ProctorAide actually records in this version so
 * the notice never claims surveillance the browser does not perform.
 */
export default function MonitoringNotice({ className }: { className?: string }) {
    return (
        <div className={`rounded-xl border border-[#efe0b6] bg-[#fbf6e7] px-4 py-3.5 text-[#6f5a1c] ${className ?? ''}`}>
            <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#a5822c]" aria-hidden="true" />
                <div className="space-y-1.5">
                    <p className="text-[10px] font-bold tracking-[0.18em] uppercase">Examination monitoring notice</p>
                    <p className="text-xs leading-relaxed">
                        Your examination activity may be monitored and recorded in accordance with ProctorAide examination policies. Any detected or
                        reported irregular activity may be reviewed by your proctor. Please follow the examination rules and do not attempt to cheat.
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#8a7433]">
                        In this version ProctorAide records your entry time for this session and any incident your proctor reports. It does not
                        monitor your device, screen, camera, or network traffic.
                    </p>
                </div>
            </div>
        </div>
    );
}
