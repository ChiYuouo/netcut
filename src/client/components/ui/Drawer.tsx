import { Drawer as VaulDrawer } from 'vaul';
import type { ComponentPropsWithoutRef } from 'react';

export const Drawer = VaulDrawer.Root;
export const DrawerTrigger = VaulDrawer.Trigger;
export const DrawerPortal = VaulDrawer.Portal;
export const DrawerClose = VaulDrawer.Close;

export function DrawerOverlay({ className = '', ...props }: ComponentPropsWithoutRef<typeof VaulDrawer.Overlay>) {
  return (
    <VaulDrawer.Overlay
      className={`fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-[2px] ${className}`}
      {...props}
    />
  );
}

export function DrawerContent({
  className = '',
  children,
  ...props
}: ComponentPropsWithoutRef<typeof VaulDrawer.Content>) {
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <VaulDrawer.Content
        className={`glass-panel fixed inset-x-0 bottom-0 z-50 rounded-t-[2rem] border-b-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl outline-none ${className}`}
        {...props}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300/90" />
        {children}
      </VaulDrawer.Content>
    </DrawerPortal>
  );
}

export function DrawerTitle({ className = '', ...props }: ComponentPropsWithoutRef<typeof VaulDrawer.Title>) {
  return <VaulDrawer.Title className={`font-heading text-lg font-extrabold text-slate-900 ${className}`} {...props} />;
}

export function DrawerDescription({
  className = '',
  ...props
}: ComponentPropsWithoutRef<typeof VaulDrawer.Description>) {
  return <VaulDrawer.Description className={`mt-0.5 truncate text-xs text-slate-500 ${className}`} {...props} />;
}
