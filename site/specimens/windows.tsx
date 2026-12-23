/** Windows, their bars and bodies, and the boxes that open over them. */
import { useEffect, useRef, useState } from "react";
import { host, type HostNode } from "bureau/host";
import { Box, Text } from "bureau/primitives";
import {
  BodyText,
  Button,
  CloseButton,
  Container,
  Frame,
  GroupBox,
  Heading,
  Icon,
  KeyRow,
  Panel,
  StatusBar,
  TitleBar,
  Toolbar,
  ToolbarSeparator,
  Well,
  Window,
} from "bureau/kit/Bureau.tsx";
import { MenuBar } from "bureau/kit/MenuBar.tsx";
import { Dialog } from "bureau/kit/Dialog.tsx";
import { MessageBox, SeverityTile } from "bureau/kit/MessageBox.tsx";
import { SavingDialog } from "bureau/kit/SavingDialog.tsx";
import { Scrim } from "bureau/kit/Scrim.tsx";
import { EmptyState, ErrorState, LoadingState } from "bureau/kit/States.tsx";
import { List, ListLabel, ListRow } from "bureau/kit/List.tsx";
import { Checkbox } from "bureau/kit/Check.tsx";
import type { SpecimenGroup } from "./specimen.ts";
import { Plate } from "./plate.tsx";

/** The game's own functions, registered from C++ (docs/integrating.md). */
const native = globalThis.__native as unknown as {
  saveCity(): void;
  quitToTitle(): void;
  loadCity(name: string): void;
};

function ProgramWindowSpecimen() {
  const [department, setDepartment] = useState("Services");
  const [gridLines, setGridLines] = useState(true);
  const menus = [
    {
      label: "Ledger",
      items: [
        { label: "New budget", shortcut: "Ctrl+N" },
        {
          label: "Save",
          shortcut: "Ctrl+S",
          onSelect: () => native.saveCity(),
        },
        {},
        { label: "Close", shortcut: "Ctrl+W" },
      ],
    },
    { label: "Edit", items: [{ label: "Undo", shortcut: "Ctrl+Z" }] },
    {
      label: "View",
      items: [{
        label: "Grid lines",
        checked: gridLines,
        onSelect: () => setGridLines(!gridLines),
      }],
    },
    { label: "Reports", items: [{ label: "Year to date" }] },
    { label: "Help", items: [{ label: "About the ledger" }] },
  ];
  return (
    <Window
      width={780}
      columnHeight={460}
      title="Budget, year 14"
      titleBarExtras={<CloseButton label="Close" />}
    >
      <MenuBar menus={menus} />
      <Toolbar>
        <Button variant="toolbar" mark="left" hint="Last year's budget." />
        <Button variant="toolbar" mark="right" hint="Next year's draft." />
        <ToolbarSeparator />
        <Button variant="toolbar" mark="rotate-left" hint="Undo." />
        <Button variant="toolbar" mark="rotate-right" hint="Redo." />
        <ToolbarSeparator />
        <Button variant="toolbar" mark="minus" hint="Cut the line by 5%." />
        <Button variant="toolbar" mark="plus" hint="Raise the line by 5%." />
        <ToolbarSeparator />
        <Button variant="toolbar" mark="info" hint="Where the money goes." />
        <ToolbarSeparator />
        <Button hint="Send the budget to the council for a vote.">
          Put to vote
        </Button>
      </Toolbar>
      <Container body="split">
        <Panel layout="key-column">
          {["Services", "Transport", "Utilities", "Safety", "Parks"].map(
            (name) => (
              <Button
                key={name}
                pressed={department === name}
                onPress={() => setDepartment(name)}
              >
                {name}
              </Button>
            ),
          )}
        </Panel>
        <Well scrollingList layout="fill">
          <List title="Services, this year">
            <ListRow>
              <ListLabel
                title="Schools"
                subtitle="12 buildings, 3,140 pupils"
              />
              <Text typeStyle="ui-15-solid">$48,200</Text>
            </ListRow>
            <ListRow selected>
              <ListLabel title="Clinics" subtitle="4 buildings, 22 beds" />
              <Text typeStyle="ui-15-solid">$31,750</Text>
            </ListRow>
            <ListRow>
              <ListLabel
                title="Waste collection"
                subtitle="Over budget by 8%"
                subtitleTone="bad"
              />
              <Text typeStyle="ui-15-solid">$22,900</Text>
            </ListRow>
            <ListRow>
              <ListLabel title="Libraries" subtitle="2 branches" />
              <Text typeStyle="ui-15-solid">$6,400</Text>
            </ListRow>
            <ListRow>
              <ListLabel title="Post offices" subtitle="3 branches" />
              <Text typeStyle="ui-15-solid">$5,150</Text>
            </ListRow>
          </List>
        </Well>
      </Container>
      <StatusBar
        pills={[
          { key: "year", label: "YEAR 14" },
          { key: "funds", label: "$1.24M", hint: "Money in the treasury." },
          {
            key: "deficit",
            label: "DEFICIT",
            alert: true,
            hint: "Spending outruns taxes this year.",
          },
        ]}
      >
        Ready
      </StatusBar>
    </Window>
  );
}

function MenuBarSpecimen() {
  const [grid, setGrid] = useState(true);
  const [traffic, setTraffic] = useState(false);
  const editor = useRef<HostNode>(null);
  // For the picture: pull the View menu down, as a click on its title does.
  useEffect(() => {
    const view = editor.current && host.focusables(editor.current)[2];
    if (view) host.press(view);
  }, []);
  const menus = [
    {
      label: "Map",
      items: [
        { label: "New map", shortcut: "Ctrl+N" },
        { label: "Open…", shortcut: "Ctrl+O" },
        { label: "Save", shortcut: "Ctrl+S" },
      ],
    },
    { label: "Edit", items: [{ label: "Undo", shortcut: "Ctrl+Z" }] },
    {
      label: "View",
      items: [
        {
          label: "Grid",
          checked: grid,
          onSelect: () => setGrid(!grid),
          hint: "Draw the tile grid over the terrain.",
        },
        {
          label: "Traffic",
          checked: traffic,
          onSelect: () => setTraffic(!traffic),
          hint: "Colour the roads by how busy they are.",
        },
        { label: "Pollution", disabled: true },
        {},
        {
          label: "Zoom in",
          shortcut: "Ctrl+=",
          hint: "Bring the camera closer to the ground.",
        },
        { label: "Zoom out", shortcut: "Ctrl+-" },
      ],
    },
    { label: "Help", items: [{ label: "Controls" }] },
  ];
  return (
    <Window ref={editor} id="map-editor" width={520} columnHeight={410}>
      <TitleBar title="Map editor" />
      <MenuBar menus={menus} />
      <Container body="split">
        <Well layout="fill" />
      </Container>
      <StatusBar>Ready</StatusBar>
    </Window>
  );
}

function TitleBarSpecimen() {
  return (
    <Plate width={440}>
      <Box direction="column" gap={12} width={400}>
        <TitleBar title="Trade routes">
          <CloseButton label="Close" />
        </TitleBar>
        <TitleBar title="Ledger" identity="good">
          <CloseButton label="Close" />
        </TitleBar>
        <TitleBar title="Granary" inactive>
          <CloseButton label="Close" />
        </TitleBar>
        <TitleBar title="Caravan from the eastern provinces, arriving in spring">
          <CloseButton label="Close" />
        </TitleBar>
      </Box>
    </Plate>
  );
}

function ToolbarSpecimen() {
  const [tool, setTool] = useState("build");
  const [speed, setSpeed] = useState("paused");
  return (
    <Frame>
      <Window width={560} title="Harbour">
        <Toolbar>
          <Button
            variant="toolbar"
            mark="hammer"
            latched={tool === "build"}
            onPress={() => setTool("build")}
            hint="Build docks, cranes and warehouses."
          />
          <Button
            variant="toolbar"
            mark="rotate-left"
            hint="Turn the piece to the left."
          />
          <Button
            variant="toolbar"
            mark="rotate-right"
            hint="Turn the piece to the right."
          />
          <ToolbarSeparator />
          <Button variant="toolbar" mark="minus" hint="Zoom out." />
          <Button variant="toolbar" mark="plus" hint="Zoom in." />
          <ToolbarSeparator />
          <Button
            variant="toolbar"
            mark="pause"
            latched={speed === "paused"}
            onPress={() => setSpeed("paused")}
            hint="Stop the clock."
          />
          <Button
            id="play"
            variant="toolbar"
            mark="play"
            latched={speed === "normal"}
            onPress={() => setSpeed("normal")}
            hint="Run the harbour at normal speed."
          />
          <Button
            variant="toolbar"
            mark="next"
            disabled
            hint="Fast forward opens once the harbour has a pilot."
          />
          <ToolbarSeparator />
          <Button variant="toolbar" hint="Set up a controller.">
            <Icon src="/icons/controller-gamepad.png" contain />
          </Button>
        </Toolbar>
        <StatusBar>Ready</StatusBar>
      </Window>
    </Frame>
  );
}

function StatusBarSpecimen() {
  return (
    <Box direction="column" gap={12} width={620}>
      <StatusBar
        pills={[
          { key: "season", label: "SPRING, YR 3" },
          { key: "speed", label: "×2" },
        ]}
      >
        Ready
      </StatusBar>
      <StatusBar
        pills={[{
          key: "caravans",
          label: "3 caravans on the road",
          variant: "counter",
        }]}
      >
        Loading the eastern map…
      </StatusBar>
      <StatusBar
        priorityText="The road to the port is flooded: 2 caravans turned back."
        pills={[{ key: "flood", label: "FLOOD", alert: true }]}
      >
        Ready
      </StatusBar>
    </Box>
  );
}

function SurfacesSpecimen() {
  return (
    <Box direction="column" width={600} height={230}>
      <Container body="split">
        <Panel layout="key-column">
          <Button>Hire</Button>
          <Button>Reassign</Button>
          <Button disabled>Promote</Button>
        </Panel>
        <Well scrollingList layout="fill">
          <List title="Crew of the Heron">
            <ListRow>
              <ListLabel title="Quartermaster" subtitle="34 days aboard" />
              <Text typeStyle="ui-15-solid">Loyal</Text>
            </ListRow>
            <ListRow>
              <ListLabel title="Navigator" subtitle="9 days aboard" />
              <Text typeStyle="ui-15-solid">Restless</Text>
            </ListRow>
            <ListRow>
              <ListLabel title="Cook" subtitle="2 days aboard" />
              <Text typeStyle="ui-15-solid">Seasick</Text>
            </ListRow>
          </List>
        </Well>
      </Container>
    </Box>
  );
}

function SettingsSpecimen() {
  const [fullScreen, setFullScreen] = useState(true);
  const [vsync, setVsync] = useState(true);
  const [subtitles, setSubtitles] = useState(false);
  return (
    <Window width={460} title="Settings">
      <Container layout={{ padding: 20, gap: 16 }}>
        <Heading>Display</Heading>
        <BodyText small>
          Screen changes take effect when you press Apply.
        </BodyText>
        <GroupBox legend="Screen">
          <Checkbox checked={fullScreen} onCheckedChange={setFullScreen}>
            Full screen
          </Checkbox>
          <Checkbox
            checked={vsync}
            onCheckedChange={setVsync}
            description="Holds the frame rate to the display's."
          >
            Vertical sync
          </Checkbox>
        </GroupBox>
        <GroupBox legend="Text">
          <Checkbox checked={subtitles} onCheckedChange={setSubtitles}>
            Subtitles
          </Checkbox>
        </GroupBox>
        <KeyRow align="end">
          <Button>Reset</Button>
          <Button isDefault>Apply</Button>
        </KeyRow>
      </Container>
    </Window>
  );
}

function DialogSpecimen() {
  const [open, setOpen] = useState(true);
  const [chosen, setChosen] = useState("Riverside");
  return (
    <Box direction="column" width={640} height={440}>
      <Window title="Riverside, year 14" layout={{ grow: 1 }}>
        <Container body="split">
          <Well layout="fill" />
        </Container>
      </Window>
      {open && (
        <Dialog
          title="Load game"
          width={460}
          onClose={() => setOpen(false)}
          footer={
            <>
              <KeyRow>
                <Button variant="danger">Delete</Button>
              </KeyRow>
              <KeyRow align="end">
                <Button onPress={() => setOpen(false)}>Cancel</Button>
                <Button isDefault onPress={() => native.loadCity(chosen)}>
                  Load
                </Button>
              </KeyRow>
            </>
          }
        >
          <Well scrollingList>
            {[
              { name: "Riverside", facts: "Year 14, 48,210 people" },
              { name: "Saltmarsh", facts: "Year 6, 9,870 people" },
              { name: "Hollow Pines", facts: "Year 2, 1,215 people" },
            ].map((save) => (
              <ListRow
                key={save.name}
                as="button"
                selected={chosen === save.name}
                onClick={() => setChosen(save.name)}
              >
                <ListLabel
                  title={save.name}
                  subtitle={save.facts}
                  size="large"
                />
              </ListRow>
            ))}
          </Well>
        </Dialog>
      )}
    </Box>
  );
}

function MessageBoxSpecimen() {
  const [asking, setAsking] = useState(true);
  return (
    <Box id="riverside" direction="column" width={600} height={300}>
      <Window title="Riverside, year 14" layout={{ grow: 1 }}>
        <Container body="split">
          <Well layout="fill" />
        </Container>
      </Window>
      {asking && (
        <MessageBox
          hostId="riverside"
          severity="question"
          title="Quit to title"
          message="Save Riverside before you quit? Everything since the last save is lost otherwise."
          buttons={[
            {
              label: "Save and quit",
              isDefault: true,
              onSelect: () => {
                native.saveCity();
                native.quitToTitle();
              },
            },
            {
              label: "Quit",
              tone: "bad",
              onSelect: () => native.quitToTitle(),
            },
            { label: "Cancel", onSelect: () => setAsking(false) },
          ]}
          onDismiss={() => setAsking(false)}
        />
      )}
    </Box>
  );
}

function SeverityTileSpecimen() {
  return (
    <Plate direction="row" gap={28}>
      {(["information", "question", "warning", "error"] as const).map(
        (severity) => (
          <Box key={severity} direction="column" align="center" gap={8}>
            <SeverityTile severity={severity} />
            <Text typeStyle="ui-15-solid">{severity}</Text>
          </Box>
        ),
      )}
    </Plate>
  );
}

function SavingDialogSpecimen() {
  return (
    <Box direction="column" width={560} height={280}>
      <Window title="Riverside, year 14" layout={{ grow: 1 }}>
        <Container body="split">
          <Well layout="fill" />
        </Container>
      </Window>
      <SavingDialog title="Saving" message="Writing Riverside to disk…" />
    </Box>
  );
}

function PauseMenuSpecimen() {
  const [paused, setPaused] = useState(true);
  return (
    <Box id="game" direction="column" width={640} height={400}>
      <Window title="Riverside, year 14" layout={{ grow: 1 }}>
        <Container body="split">
          <Well layout="fill" />
        </Container>
      </Window>
      {paused && (
        <Scrim rootId="game">
          <Window width={260} title="Paused">
            <Box direction="column" gap={8} padding={16}>
              <Button wide autoFocus onPress={() => setPaused(false)}>
                Resume
              </Button>
              <Button wide onPress={() => native.saveCity()}>Save</Button>
              <Button wide>Settings</Button>
              <Button
                wide
                variant="danger"
                onPress={() => native.quitToTitle()}
              >
                Quit to title
              </Button>
            </Box>
          </Window>
        </Scrim>
      )}
    </Box>
  );
}

function EmptyStateSpecimen() {
  return (
    <Window width={420} title="Controllers">
      <Container layout={{ padding: 12 }}>
        <Well>
          <EmptyState
            icon={<Icon src="/icons/controller-gamepad.png" contain />}
            help="Plug one in or pair it, and its buttons can be set here."
            action={<Button>Look again</Button>}
          >
            No controller is connected.
          </EmptyState>
        </Well>
      </Container>
    </Window>
  );
}

function ErrorStateSpecimen() {
  return (
    <Window width={560} title="Trade report">
      <Container layout={{ padding: 12 }}>
        <ErrorState
          help="The port is still writing its ledger. Try again in a moment."
          code="ledger.sav: busy (EAGAIN)"
          action={<Button>Retry</Button>}
        >
          The trade report could not be loaded.
        </ErrorState>
      </Container>
    </Window>
  );
}

function LoadingStateSpecimen() {
  return (
    <Window width={380} title="Harvest report">
      <LoadingState>Counting the harvest…</LoadingState>
    </Window>
  );
}

export const WINDOWS: SpecimenGroup = {
  id: "windows",
  title: "Windows and dialogs",
  about:
    "The frame a program's interface lives in, and the boxes that interrupt it. A window is built from parts stacked top to bottom: a title bar, a menu bar, a toolbar, a body of panels and wells, and a status bar. The modal boxes take the keyboard and the controller's cancel while they are up and give focus back when they close, so a program never handles any of that itself.",
  specimens: [
    {
      id: "program-window",
      title: "Window",
      about:
        "The frame a program sits in: a flat plate with one ink ring, its title bar, and whatever bars and body the program stacks inside. With `columnHeight` the parts stand in a column and the body takes the height the bars leave, and every control's `hint` reaches the `StatusBar` at the foot.",
      source: "kit/Bureau.tsx",
      names: [
        "Window",
        "Toolbar",
        "ToolbarSeparator",
        "Container",
        "Panel",
        "Well",
        "StatusBar",
      ],
      render: ProgramWindowSpecimen,
    },
    {
      id: "menu-bar",
      title: "MenuBar",
      about:
        "Pull-down menus declared as data. The bar handles the pointer, the arrow keys, Alt and an underlined letter, and the controller; each item's `shortcut` is printed and bound to the same action, and the highlighted item's `hint` shows in the status bar.",
      source: "kit/MenuBar.tsx",
      names: ["MenuBar"],
      render: MenuBarSpecimen,
      hover: "map-editor",
    },
    {
      id: "title-bar",
      title: "TitleBar",
      about:
        "A window's name and its close key. It drains to grey on a window without focus with `inactive`, takes a program's own colour with `identity`, and cuts a long name short rather than pushing the keys off the bar.",
      source: "kit/Bureau.tsx",
      names: ["TitleBar", "CloseButton"],
      render: TitleBarSpecimen,
    },
    {
      id: "toolbar",
      title: "Toolbar and status hints",
      about:
        "A row of square keys for what the window can do now, in groups split by `ToolbarSeparator`. A `latched` key stays sunk while its tool or view is the one in use. Inside a `Frame`, a key's `hint` shows in the status bar while the pointer or focus rests on it, here over the play key.",
      source: "kit/Bureau.tsx",
      names: ["Toolbar", "ToolbarSeparator", "Frame", "Icon"],
      render: ToolbarSpecimen,
      hover: "play",
    },
    {
      id: "status-bar",
      title: "StatusBar",
      about:
        "The strip at a window's foot. It shows `priorityText` first, then the hint of the control the player is on, then its own children, so a hint never hides a result the player asked for. Pills at the right hold short readings: `alert` fills one in red and `counter` sets a count in words.",
      source: "kit/Bureau.tsx",
      names: ["StatusBar"],
      render: StatusBarSpecimen,
    },
    {
      id: "surfaces",
      title: "Container, Panel and Well",
      about:
        "The grounds a program's body is built from. A `Panel` is raised and holds controls; a `Well` is sunken and holds data. `Container` with `body=\"split\"` sets them side by side on the window's ground, and `layout` names the usual places: `fill`, `key-column` and `key-row`.",
      source: "kit/Bureau.tsx",
      names: ["Container", "Panel", "Well"],
      render: SurfacesSpecimen,
    },
    {
      id: "group-box",
      title: "GroupBox and form text",
      about:
        "An etched frame around related settings, its legend knocked out of the top rule. `Heading` and `BodyText` set a form's headings and prose in the chrome's type, and `KeyRow` gathers a window's keys at one edge, dropping a translated label that no longer fits onto a second line.",
      source: "kit/Bureau.tsx",
      names: ["GroupBox", "Heading", "BodyText", "KeyRow"],
      render: SettingsSpecimen,
    },
    {
      id: "dialog",
      title: "Dialog",
      about:
        "The modal window a program opens in: a scrim over the game, a title bar with its close key, one scrolling body, and keys in a `footer` that stays put under it. It takes focus and returns it, keeps Tab inside, closes on Escape or the controller's cancel, and moves between its controls with the D-pad.",
      source: "kit/Dialog.tsx",
      names: ["Dialog"],
      render: DialogSpecimen,
      window: { width: 648, height: 448 },
    },
    {
      id: "message-box",
      title: "MessageBox",
      about:
        "One box for errors, warnings, information and questions. It snaps in with focus on its default key: Enter presses that key, and Escape or the controller's cancel dismisses the box. With `supportDetails` it adds a report the player can select and copy.",
      source: "kit/MessageBox.tsx",
      names: ["MessageBox"],
      render: MessageBoxSpecimen,
      at: 400,
    },
    {
      id: "severity-tile",
      title: "SeverityTile",
      about:
        "The mark a message box carries: a glyph knocked out of a tone's fill. Information and a question share the title bar's colour and differ only in the glyph.",
      source: "kit/MessageBox.tsx",
      names: ["SeverityTile"],
      render: SeverityTileSpecimen,
    },
    {
      id: "saving-dialog",
      title: "SavingDialog",
      about:
        "A blocking save window over every other layer. While it is up, keys and controller buttons reach nothing underneath. Without `onDone` its bar sways until the caller unmounts it; with `onDone` the bar fills over a 900 ms beat and then calls back.",
      source: "kit/SavingDialog.tsx",
      names: ["SavingDialog"],
      render: SavingDialogSpecimen,
      window: { width: 568, height: 288 },
      frames: 6,
      frameMs: 400,
    },
    {
      id: "scrim",
      title: "Scrim",
      about:
        "The dimmed layer every modal sits on, centring what it holds above the game's instruments and below the kit's pop-ups. A game puts its own modal screens on it, such as a pause menu; `rootId` keeps it to one part of the interface.",
      source: "kit/Scrim.tsx",
      names: ["Scrim"],
      render: PauseMenuSpecimen,
    },
    {
      id: "empty-state",
      title: "EmptyState",
      about:
        "What a body shows before it has anything in it: a picture, the message, a quieter `help` line, and usually a key that would fill it. It is centred in the room the rows would take.",
      source: "kit/States.tsx",
      names: ["EmptyState"],
      render: EmptyStateSpecimen,
    },
    {
      id: "error-state",
      title: "ErrorState",
      about:
        "A failure in place of a body: the severity on a tone tile at the left, then what failed, what the player can do about it in `help`, and the machine's own words in mono under `code`.",
      source: "kit/States.tsx",
      names: ["ErrorState"],
      render: ErrorStateSpecimen,
    },
    {
      id: "loading-state",
      title: "LoadingState",
      about:
        "The wait while a program's first fetch is in flight. It stands on the window's own ground, or a tabbed window's darker one, so nothing changes colour when the data arrives. Give it words, unless your assets hold a picture for it at `/img/hourglass.gif`: Bureau ships none, and without either it is blank.",
      source: "kit/States.tsx",
      names: ["LoadingState"],
      render: LoadingStateSpecimen,
    },
  ],
};
