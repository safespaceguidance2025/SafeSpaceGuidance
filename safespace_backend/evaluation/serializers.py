from rest_framework import serializers
from .models import Evaluation, ExportLog
from datetime import date


class CreateEvaluationSerializer(serializers.Serializer):
    eval_feeling = serializers.ChoiceField(
        choices=['HE', 'RE', 'IN', 'IL'],
        required=True
    )


class UpdateEvaluationSerializer(serializers.Serializer):
    eval_feeling = serializers.ChoiceField(
        choices=['HE', 'RE', 'IN', 'IL'],
        required=True
    )
    
    def validate(self, data):
        evaluation = self.instance
        if evaluation:
            eval_date = evaluation.eval_timestamp.date()
            today = date.today()
            if eval_date != today:
                raise serializers.ValidationError(
                    "Can only edit evaluations from today."
                )
        return data


class EvaluationSerializer(serializers.ModelSerializer):
    user_fname = serializers.CharField(source='user_id.fname', read_only=True)
    user_mname = serializers.CharField(source='user_id.mname', read_only=True)
    user_lname = serializers.CharField(source='user_id.lname', read_only=True)
    
    class Meta:
        model = Evaluation
        fields = [
            'eval_id',
            'eval_timestamp',
            'eval_feeling',
            'user_id',
            'user_fname',
            'user_mname',
            'user_lname'
        ]
        read_only_fields = ['eval_id', 'eval_timestamp']


class ExportLogSerializer(serializers.ModelSerializer):
    exported_by_name = serializers.SerializerMethodField()
    # exported_by_name = serializers.CharField(source='exported_by.fname + " " + exported_by.lname', read_only=True)
    
    class Meta:
        model = ExportLog
        fields = [
            'export_id',
            'export_timestamp',
            'exported_by',
            'exported_by_name',
            'export_record_count',
            'export_format',
            'is_data_truncated',
            'truncated_record_count',
            'notes'
        ]
        read_only_fields = [
            'export_id',
            'export_timestamp',
            'exported_by',
            'export_record_count',
            'truncated_record_count'
        ]

    def get_exported_by_name(self, obj):
        return f"{obj.exported_by.fname} {obj.exported_by.lname}"