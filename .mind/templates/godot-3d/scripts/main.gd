extends Node3D

# Minimal playable slice: ground + player + WASD + follow camera + telemetry.
# With --playable-gate the scene drives the player for one second, measures the
# displacement and writes user://playable_probe.json before quitting.

var player: CharacterBody3D
var camera: Camera3D

var frames := 0
var elapsed_ms := 0.0
var errors: Array[String] = []

var probe_mode := false
var probe_time := 0.0
var probe_start := Vector3.ZERO
var probe_end := Vector3.ZERO
var probe_forward := false

const SPEED := 4.0

func _ready() -> void:
	probe_mode = "--playable-gate" in OS.get_cmdline_user_args()

	var light := DirectionalLight3D.new()
	light.position = Vector3(6, 12, 8)
	light.rotation_degrees = Vector3(-50, -30, 0)
	add_child(light)

	var ground := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(60, 60)
	ground.mesh = plane
	add_child(ground)

	player = CharacterBody3D.new()
	player.position = Vector3(0, 0.5, 0)

	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	mesh.mesh = box
	player.add_child(mesh)

	var shape := CollisionShape3D.new()
	var box_shape := BoxShape3D.new()
	shape.shape = box_shape
	player.add_child(shape)

	camera = Camera3D.new()
	camera.position = Vector3(0, 4, 7)
	player.add_child(camera)

	add_child(player)
	probe_start = player.position

func _physics_process(delta: float) -> void:
	frames += 1
	elapsed_ms += delta * 1000.0

	var direction := Vector3.ZERO
	if Input.is_key_pressed(KEY_W) or probe_forward:
		direction.z -= 1
	if Input.is_key_pressed(KEY_S):
		direction.z += 1
	if Input.is_key_pressed(KEY_A):
		direction.x -= 1
	if Input.is_key_pressed(KEY_D):
		direction.x += 1

	player.velocity = direction.normalized() * SPEED if direction.length() > 0 else Vector3.ZERO
	player.move_and_slide()

	camera.global_position = player.position + Vector3(0, 4, 7)
	camera.look_at(player.position)

	if probe_mode:
		probe_time += delta
		if probe_time > 0.2 and probe_time < 1.2:
			probe_forward = true
		elif probe_time >= 1.2:
			probe_forward = false
			probe_end = player.position
			_write_probe()
			probe_mode = false

func _write_probe() -> void:
	var data := {
		"ready": true,
		"errors": errors,
		"frames": frames,
		"elapsedMs": elapsed_ms,
		"player": {"x": probe_start.x, "y": probe_start.y, "z": probe_start.z},
		"playerEnd": {"x": probe_end.x, "y": probe_end.y, "z": probe_end.z},
		"displacement": probe_start.distance_to(probe_end),
	}
	var file := FileAccess.open("user://playable_probe.json", FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(data))
		file.close()
	print("PLAYABLE_PROBE " + JSON.stringify(data))
	get_tree().quit()
