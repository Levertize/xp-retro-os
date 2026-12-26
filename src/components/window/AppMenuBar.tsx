import * as Menubar from '@radix-ui/react-menubar';

export type MenuItemConfig =
  | {
      type: 'separator';
      id?: string;
    }
  | {
      type?: 'item';
      id?: string;
      label: string;
      shortcut?: string;
      disabled?: boolean;
      checked?: boolean;
      onSelect?: () => void;
    };

export interface MenuConfig {
  id?: string;
  label: string;
  items: MenuItemConfig[];
}

export interface AppMenuBarProps {
  menus: MenuConfig[];
  className?: string;
}

export function AppMenuBar({ menus, className = '' }: AppMenuBarProps) {
  return (
    <Menubar.Root className={`xp-menubar ${className}`}>
      {menus.map((menu, menuIdx) => (
        <Menubar.Menu key={menu.id ?? `${menu.label}-${menuIdx}`}>
          <Menubar.Trigger className="xp-menu-trigger">{menu.label}</Menubar.Trigger>
          <Menubar.Portal>
            <Menubar.Content
              align="start"
              sideOffset={1}
              className="xp-menu-popup"
            >
              {menu.items.map((item, itemIdx) => {
                if (item.type === 'separator') {
                  return (
                    <Menubar.Separator
                      key={item.id ?? `sep-${itemIdx}`}
                      className="xp-menu-separator"
                    />
                  );
                }

                return (
                  <Menubar.Item
                    key={item.id ?? `${item.label}-${itemIdx}`}
                    disabled={item.disabled}
                    onSelect={item.onSelect}
                    className="xp-menu-item"
                  >
                    <span className="flex items-center gap-2">
                      <span className="inline-block w-3 text-center text-[11px]">
                        {item.checked ? '✓' : ''}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.shortcut && (
                      <span className="ml-4 text-[11px] opacity-75">{item.shortcut}</span>
                    )}
                  </Menubar.Item>
                );
              })}
            </Menubar.Content>
          </Menubar.Portal>
        </Menubar.Menu>
      ))}
    </Menubar.Root>
  );
}
