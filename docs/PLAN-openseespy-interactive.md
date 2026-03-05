# Plan: Interactive 3D Viewer Integration

## Overview

Give the agent the ability to open and control the Three.js structural viewer. The agent can open the browser, add/modify model elements, and visualize results in real-time. Bidirectional: the agent can also query user selections in the viewer.

---

## Architecture

```
Agent → viewer_cmd tool → Backend WS Server ←──WebSocket──→ Viewer (Three.js)
              │                   ↑
              │                   └── selection_changed (push)
              └─ "open" action: launches browser directly
```

The viewer already connects to `ws://localhost:8000/ws/1` on load. The backend acts as a bridge between agent HTTP requests and viewer WebSocket messages.

---

## Implementation Steps

### 1. Add Tool Schema (`src/agent/tools_schema.ts`)

```typescript
export const viewer_command = Type.Object({
  action: Type.Union([
    Type.Literal("open"),
    Type.Literal("add_nodes"),
    Type.Literal("add_members"),
    Type.Literal("add_bc"),
    Type.Literal("add_linear_load"),
    Type.Literal("get_scene_info"),
    Type.Literal("get_selection"),
    Type.Literal("clear"),
  ], { description: "Viewer action to perform" }),
  data: Type.Optional(Type.Any({ description: "Action payload (nodes, members, etc.)" })),
});
```

### 2. Add Tool Definition (`src/agent/tools.ts`)

```typescript
import { exec } from "child_process";

export const viewerCommandTool: ToolDefinition<typeof schemas.viewer_command> = {
  name: "viewer_cmd",
  label: "3D Viewer",
  description: `Control the 3D structural model viewer.

Actions:
- open: Launch viewer in browser (call this first)
- get_scene_info: Get current model state
- get_selection: Get currently selected elements → [{ type, id }]
- add_nodes: Add nodes { data: [{ id, x, y, z, name? }] }
- add_members: Add members { data: [{ id, nodei, nodej, section, label? }] }
- add_bc: Add boundary conditions { data: [{ id, type, targets, dx, dy, dz, rx, ry, rz }] }
- add_linear_load: Add loads { data: [{ id, type, targets, name, value }] }
- clear: Clear the model`,

  parameters: schemas.viewer_command,
  execute: async (_id, params, _signal, _onUpdate, _ctx) => {
    if (params.action === "open") {
      exec("start http://localhost:5173"); // Windows: opens default browser
      return { content: [{ type: "text", text: "Viewer opened in browser" }], details: { opened: true } };
    }
    return backendRequest("/viewer/command", params as Record<string, unknown>);
  },
};
```

Add to `customTools` array:

```typescript
export const customTools = [
  // ... existing tools
  viewerCommandTool,
];
```

### 3. Backend WebSocket Bridge (Python/FastAPI)

Add WebSocket endpoint and command handler:

```python
from fastapi import FastAPI, WebSocket
from typing import Dict
import asyncio
import json
import uuid

app = FastAPI()

# Connected viewer clients
viewer_connections: Dict[str, WebSocket] = {}
pending_responses: Dict[str, asyncio.Future] = {}
current_selection: Dict[str, list] = {}  # Store selection per session

@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await websocket.accept()
    viewer_connections[session_id] = websocket
    print(f"Viewer connected: {session_id}")
    try:
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)

            # Handle selection push from viewer
            if msg.get("message") == "selection_changed":
                current_selection[session_id] = msg.get("data", [])
                continue

            # Route response to waiting request
            if msg.get("id") in pending_responses:
                pending_responses[msg["id"]].set_result(msg)
    except Exception as e:
        print(f"Viewer disconnected: {session_id}")
        viewer_connections.pop(session_id, None)

@app.post("/viewer/command")
async def viewer_command(action: str, data: dict = None):
    session_id = "1"

    ws = viewer_connections.get(session_id)
    if not ws:
        return {"error": "Viewer not connected. Open viewer first."}

    msg_id = str(uuid.uuid4())
    message = {"message": action, "id": msg_id, "data": data or []}

    # Create future for response
    loop = asyncio.get_event_loop()
    future = loop.create_future()
    pending_responses[msg_id] = future

    await ws.send_text(json.dumps(message))

    try:
        response = await asyncio.wait_for(future, timeout=5.0)
        return response
    except asyncio.TimeoutError:
        return {"error": "Viewer response timeout"}
    finally:
        pending_responses.pop(msg_id, None)

@app.get("/viewer/selection")
async def get_selection(session_id: str = "1"):
    """Fast endpoint to get current selection without WebSocket round-trip."""
    return {"selection": current_selection.get(session_id, [])}
```

### 4. Viewer: Handle `get_selection` Message

Add to `buckle/frontend/src/model/WebSocket/WebSocket.ts`:

```typescript
case 'get_selection':
  const selected = this.model.selector.selectedElements.map(el => ({
    type: el.userData?.type || 'unknown',
    id: el.userData?.id,
  }));
  answer = {
    message: 'Current selection',
    id: id,
    data: selected,
    success: true
  };
  break;
```

### 5. Viewer: Push Selection Changes (Optional but Recommended)

Add to `buckle/frontend/src/model/Geometry/Helpers/Selector.ts` when selection changes:

```typescript
// After updating selectedElements
if (this.model.ws.isConnected()) {
  this.model.ws.send({
    message: "selection_changed",
    data: this.selectedElements.map(el => ({
      type: el.userData?.type || 'unknown',
      id: el.userData?.id,
    }))
  });
}
```

---

## Viewer WebSocket Protocol

The viewer (`buckle/frontend`) handles these messages in `src/model/WebSocket/WebSocket.ts`:

| Message | Data Format | Description |
|---------|-------------|-------------|
| `get_scene_info` | `{}` | Returns full model state |
| `get_selection` | `{}` | Returns selected elements `[{ type, id }]` |
| `add_nodes` | `[{ id, x, y, z, name? }]` | Add nodes to scene |
| `add_members` | `[{ id, nodei, nodej, section, label? }]` | Add beam/column elements |
| `add_bc` | `[{ id, type, targets, dx, dy, dz, rx, ry, rz }]` | Add boundary conditions |
| `add_linear_load` | `[{ id, type, targets, name, value }]` | Add distributed loads |

**Viewer → Backend (push):**

| Message | Data Format | Description |
|---------|-------------|-------------|
| `selection_changed` | `[{ type, id }]` | Pushed when user selection changes |

---

## Files to Modify

| File | Change |
|------|--------|
| `src/agent/tools_schema.ts` | Add `viewer_command` schema with `get_selection` |
| `src/agent/tools.ts` | Add `viewerCommandTool`, add to `customTools` |
| Backend (FastAPI) | Add `/ws/{session_id}`, `/viewer/command`, `/viewer/selection` endpoints |
| `buckle/frontend/.../WebSocket.ts` | Add `get_selection` case handler |
| `buckle/frontend/.../Selector.ts` | Push selection changes via WebSocket |

---

## Example Workflows

### Creating a Model

```
User: "Create a simple cantilever beam and show it"

Agent:
1. viewer_cmd({ action: "open" })
   → Opens browser at http://localhost:5173

2. viewer_cmd({
     action: "add_nodes",
     data: [
       { id: 1, x: 0, y: 0, z: 0 },
       { id: 2, x: 5, y: 0, z: 0 }
     ]
   })
   → Nodes appear in viewer

3. viewer_cmd({
     action: "add_members",
     data: [{ id: 1, nodei: 1, nodej: 2, section: 2, label: "Beam 1" }]
   })
   → Beam element appears

4. viewer_cmd({
     action: "add_bc",
     data: [{ id: 1, type: "fixed", targets: [1], dx: 1, dy: 1, dz: 1, rx: 1, ry: 1, rz: 1 }]
   })
   → Fixed support symbol appears at node 1

Agent: "I've created a cantilever beam. You can see it in the viewer."
```

### Using Selection

```
User: "Fix the selected nodes"

Agent:
1. viewer_cmd({ action: "get_selection" })
   → { data: [{ type: "node", id: 3 }, { type: "node", id: 7 }] }

2. viewer_cmd({
     action: "add_bc",
     data: [{
       id: 100,
       type: "fixed",
       targets: [3, 7],
       dx: 1, dy: 1, dz: 1,
       rx: 1, ry: 1, rz: 1
     }]
   })
   → Fixed supports appear at nodes 3 and 7

Agent: "Done. I've added fixed supports to nodes 3 and 7."
```

```
User: "Apply a 50kN downward load to the selected nodes"

Agent:
1. viewer_cmd({ action: "get_selection" })
   → { data: [{ type: "node", id: 5 }] }

2. viewer_cmd({
     action: "add_linear_load",
     data: [{
       id: 200,
       type: "nodal",
       name: "Point Load",
       targets: [5],
       value: { x: 0, y: -50, z: 0 }
     }]
   })

Agent: "Applied a 50kN downward load to node 5."
```

---

## Future Enhancements

- **Multi-session support**: Use session IDs to support multiple concurrent viewers
- **Analysis results**: Stream deformed shapes and force diagrams to viewer
- **Screenshots**: Capture viewer state as images for reports
- **Edit/delete**: Add actions to modify or remove existing elements
