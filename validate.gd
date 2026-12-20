extends SceneTree

func _initialize() -> void:
	var value = JSON.parse_string(FileAccess.get_file_as_string("res://draft.json"))
	if value is Dictionary:
		var issue = preload("res://CaseValidator.gd").validate(value)
		print("STUDIO_RESULT ", JSON.stringify(issue))
		quit(0)
	else:
		quit(1)
