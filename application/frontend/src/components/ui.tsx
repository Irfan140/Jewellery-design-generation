import { Dialog, Slot } from 'radix-ui'
import { cva } from 'class-variance-authority'
import { twMerge } from 'tailwind-merge'
import { clsx } from 'clsx'
import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
const styles = cva('btn', { variants: { variant: { solid: 'solid', outline: 'outlineBtn' } } })
export function Button({
  asChild,
  variant = 'solid',
  className,
  ...props
}: ComponentProps<'button'> & { asChild?: boolean; variant?: 'solid' | 'outline' }) {
  const Tag = asChild ? Slot.Root : 'button'
  return <Tag className={twMerge(clsx(styles({ variant }), className))} {...props} />
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content aria-describedby={undefined} className="modal">
          <div className="row">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
