"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { MemberAvatar } from "@/features/groups/group-sheet";
import { cn } from "@/lib/cn";
import type { IsoDate } from "@/lib/dates/calendar";
import {
  boardColumns,
  dueLabel,
  TASK_STATUS_LABEL,
  TASK_STATUSES,
  type LabelColor,
  type TaskRow,
  type TaskStatus,
  type TeamPerson,
} from "@/lib/extension/model";
import { useOnline } from "@/lib/hooks/use-online";
import { SUBJECT_BG } from "@/lib/subjects/colors";
import { positionAt } from "@/lib/subjects/subjects";
import { friendlyError } from "@/lib/supabase/errors";
import { useMoveTask } from "./queries";

type Layout = Record<TaskStatus, string[]>;

const isStatus = (id: UniqueIdentifier): id is TaskStatus =>
  (TASK_STATUSES as readonly UniqueIdentifier[]).includes(id);

function containerOf(layout: Layout, id: UniqueIdentifier): TaskStatus | null {
  if (isStatus(id)) return id;
  return TASK_STATUSES.find((status) => layout[status].includes(String(id))) ?? null;
}

/**
 * The keyboard: up and down move within the column (dnd-kit's own rule); left and right go to the
 * column beside, onto its first card (or its top, when it is empty).
 */
const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  if (event.code !== "ArrowRight" && event.code !== "ArrowLeft") return sortableKeyboardCoordinates(event, args);
  event.preventDefault();
  const { active, droppableRects, droppableContainers } = args.context;
  const from = active?.data.current?.sortable?.containerId as TaskStatus | undefined;
  if (!from) return undefined;
  const to = TASK_STATUSES[TASK_STATUSES.indexOf(from) + (event.code === "ArrowRight" ? 1 : -1)];
  if (!to) return undefined;
  let first: { left: number; top: number } | null = null;
  for (const entry of droppableContainers.getEnabled()) {
    if (entry.id === active?.id || entry.data.current?.sortable?.containerId !== to) continue;
    const rect = droppableRects.get(entry.id);
    if (rect && (!first || rect.top < first.top)) first = rect;
  }
  if (first) return { x: first.left, y: first.top };
  const column = droppableRects.get(to);
  // Below the column's title.
  return column ? { x: column.left + 14, y: column.top + 52 } : undefined;
};

interface BoardProps {
  tasks: readonly TaskRow[];
  today: IsoDate;
  /** Each card's responsibles (people of the team). */
  assignees: ReadonlyMap<string, readonly Responsible[]>;
  onOpen: (task: TaskRow) => void;
  onAdd: (status: TaskStatus) => void;
}

type Responsible = Pick<TeamPerson, "user_id" | "name" | "avatar_path" | "is_me">;
const NONE: readonly Responsible[] = [];

/** "Folder educativo, Material, responsáveis: você e Bia". */
function cardLabel(task: TaskRow, who: readonly Responsible[]): string {
  const names = who.map((p) => (p.is_me ? "você" : p.name || "sem nome"));
  const people =
    names.length === 0
      ? ""
      : `, ${names.length === 1 ? "responsável" : "responsáveis"}: ${
          names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`
        }`;
  return `${task.title}${task.label ? `, ${task.label}` : ""}${people}`;
}

/**
 * The board (Extensao.html): A fazer, Fazendo and Feito. A card is dragged with the mouse, the pen
 * or a finger (press a moment, then drag: a quick swipe still scrolls), and with the keyboard
 * (Space picks it up, the arrows move it, Space drops it; Enter opens it). Only the moved card is
 * written: its column and the midpoint between its new neighbours.
 */
export function Board({ tasks, today, assignees, onOpen, onAdd }: BoardProps) {
  const online = useOnline();
  const move = useMoveTask();
  const columns = boardColumns(tasks);
  const [dragging, setDragging] = useState<{ id: string; layout: Layout } | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const byId = new Map(tasks.map((t) => [t.id, t]));
  const layout: Layout = dragging?.layout ?? {
    a_fazer: columns.a_fazer.map((t) => t.id),
    fazendo: columns.fazendo.map((t) => t.id),
    feito: columns.feito.map((t) => t.id),
  };
  const titleOf = (id: UniqueIdentifier) =>
    isStatus(id) ? TASK_STATUS_LABEL[id] : (byId.get(String(id))?.title ?? "tarefa");

  function onDragStart({ active }: DragStartEvent) {
    setDragging({ id: String(active.id), layout });
  }

  // Over another column: the card joins it right away, so the cards there make room.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!dragging || !over) return;
    const from = containerOf(dragging.layout, active.id);
    const to = containerOf(dragging.layout, over.id);
    if (!from || !to || from === to) return;
    const target = dragging.layout[to];
    const overIndex = isStatus(over.id) ? target.length : target.indexOf(String(over.id));
    const next: Layout = {
      ...dragging.layout,
      [from]: dragging.layout[from].filter((id) => id !== active.id),
      [to]: [...target.slice(0, overIndex), String(active.id), ...target.slice(overIndex)],
    };
    setDragging({ ...dragging, layout: next });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const current = dragging;
    setDragging(null);
    if (!current || !over) return;
    const id = String(active.id);
    const task = byId.get(id);
    const status = containerOf(current.layout, id);
    if (!task || !status) return;
    // The column as it ends: dropped over another card of it, the card takes that card's place.
    const list = current.layout[status];
    const from = list.indexOf(id);
    const to = isStatus(over.id) ? from : list.indexOf(String(over.id));
    const final = to === -1 || to === from ? list : arrayMove(list, from, to);
    const index = final.indexOf(id);
    if (task.status === status && columns[status].map((t) => t.id).indexOf(id) === index) return;
    const neighbours = final.filter((other) => other !== id).map((other) => byId.get(other)!);
    move.mutate(
      { id, status, position: positionAt(neighbours, index) },
      {
        onError: (error) =>
          toast({ title: "Não foi possível mover a tarefa", description: friendlyError(error), tone: "danger" }),
      },
    );
  }

  const active = dragging ? byId.get(dragging.id) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      // The board scrolls sideways under a drag on narrow screens: measure the columns again as it moves.
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Para mover, aperte Espaço, use as setas para trocar de lugar ou de coluna e aperte Espaço de novo para soltar. Esc cancela. Enter abre a tarefa.",
        },
        announcements: {
          onDragStart: ({ active }) => `Movendo “${titleOf(active.id)}”.`,
          onDragOver: ({ active, over }) => (over ? `“${titleOf(active.id)}” sobre “${titleOf(over.id)}”.` : undefined),
          onDragEnd: ({ active, over }) =>
            over ? `“${titleOf(active.id)}” solta em “${titleOf(over.id)}”.` : "Movimento cancelado.",
          onDragCancel: () => "Movimento cancelado.",
        },
      }}
    >
      <div
        className={cn(
          "flex min-w-0 gap-3.5",
          // Phones and the Galaxy Tab upright: one column at a time, swiped sideways. No snapping
          // while a card is dragged: it would pull the board back against the automatic scroll.
          "max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:pb-2 max-md:[scrollbar-width:none]",
          !dragging && "max-md:snap-x max-md:snap-mandatory",
        )}
      >
        {TASK_STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            count={layout[status].length}
            onAdd={() => onAdd(status)}
            online={online}
          >
            <SortableContext id={status} items={layout[status]} strategy={verticalListSortingStrategy}>
              <ul className="m-0 flex min-h-16 list-none flex-col gap-2.5 p-0">
                {layout[status].map((id) => {
                  const task = byId.get(id);
                  return task ? (
                    <SortableCard
                      key={id}
                      task={task}
                      who={assignees.get(id) ?? NONE}
                      today={today}
                      onOpen={onOpen}
                      disabled={!online}
                    />
                  ) : null;
                })}
              </ul>
            </SortableContext>
          </Column>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? (
          <CardBody
            task={active}
            who={assignees.get(active.id) ?? NONE}
            today={today}
            className="rotate-1 shadow-float"
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  count,
  onAdd,
  online,
  children,
}: {
  status: TaskStatus;
  count: number;
  onAdd: () => void;
  online: boolean;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const label = TASK_STATUS_LABEL[status];
  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-2.5 rounded-card bg-subtle p-3.5 transition-colors duration-150",
        "max-md:w-[82%] max-md:flex-none max-md:snap-start",
        isOver && "bg-active",
      )}
    >
      <div className="flex items-center justify-between px-1 py-0.5">
        <h2 className="m-0 text-sm font-semibold whitespace-nowrap text-fg">
          {label} <span className="font-medium text-fg-2">{count}</span>
        </h2>
        <IconButton
          icon={Plus}
          label={`Adicionar em ${label}`}
          variant="ghost"
          size="s"
          onClick={onAdd}
          disabled={!online}
        />
      </div>
      {children}
    </section>
  );
}

function SortableCard({
  task,
  who,
  today,
  onOpen,
  disabled,
}: {
  task: TaskRow;
  who: readonly Responsible[];
  today: IsoDate;
  onOpen: (task: TaskRow) => void;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled,
    attributes: { roleDescription: "tarefa arrastável" },
  });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button
        ref={setActivatorNodeRef}
        type="button"
        onClick={() => onOpen(task)}
        {...attributes}
        {...listeners}
        // Offline only dragging stops: the card still opens, so it isn't announced as disabled.
        aria-disabled={undefined}
        aria-label={cardLabel(task, who)}
        className="block w-full touch-manipulation text-left"
      >
        <CardBody task={task} who={who} today={today} className={cn(isDragging && "opacity-40")} />
      </button>
    </li>
  );
}

function CardBody({
  task,
  who,
  today,
  className,
}: {
  task: TaskRow;
  who: readonly Responsible[];
  today: IsoDate;
  className?: string;
}) {
  const done = task.status === "feito";
  const due = task.due_date ? dueLabel(task.due_date, today, done) : null;
  return (
    <span
      className={cn(
        "flex flex-col gap-2.5 rounded-lg border border-line bg-surface p-3.5 shadow-[0_1px_2px_rgba(31,42,51,0.05)] transition-shadow duration-150 hover:shadow-card",
        className,
      )}
    >
      {task.label && (
        <span
          className={cn(
            "inline-flex h-6 max-w-full self-start items-center truncate rounded-full px-2.5 text-xs font-medium text-ink",
            SUBJECT_BG[(task.label_color as LabelColor | null) ?? "celeste"],
          )}
        >
          {task.label}
        </span>
      )}
      <span
        // Long Portuguese words break where a dictionary would ("hiperten-são"), not at any letter.
        lang="pt-BR"
        className={cn(
          "text-sm leading-5 font-medium hyphens-auto wrap-break-word",
          done ? "text-fg-2 line-through" : "text-fg",
        )}
      >
        {task.title}
      </span>
      {(due || who.length > 0) && (
        <span className="flex items-center justify-between gap-2">
          {/* The names are in the card's label; here only the faces. */}
          <span aria-hidden className="flex">
            {who.map((p, i) => (
              <MemberAvatar
                key={p.user_id}
                name={p.name}
                path={p.avatar_path}
                userId={p.user_id}
                me={p.is_me}
                size={32}
                className={cn("ring-2 ring-surface", i > 0 && "-ml-1")}
              />
            ))}
          </span>
          {due && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs",
                due.late ? "font-semibold text-danger-text" : "text-fg-2",
              )}
            >
              <CalendarDays aria-hidden size={14} strokeWidth={1.75} />
              {due.late && <span className="sr-only">Atrasada: </span>}
              {due.text}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
