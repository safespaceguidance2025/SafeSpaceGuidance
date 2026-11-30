from rest_framework import serializers
from .models import Visitor_LogBook, Purpose_Visit

class VisitorLogBookSerializer(serializers.Serializer):
    fullName = serializers.CharField(max_length=200, allow_blank=False, required=True)
    program = serializers.CharField(max_length=100, allow_blank=True, required=False)
    purpose_visit_id = serializers.IntegerField()
    description = serializers.CharField(max_length=1000, allow_blank=True, required=False)

    def validate_fullName(self, value):
        value = " ".join(value.split())
        return value.strip().title()
    
    def validate_program(self, value):
        value = " ".join(value.split())
        return value.strip().title()
    
    def create_visitor_logbook(self, validated_data):
        try:
            purpose_visit = Purpose_Visit.objects.get(pk=validated_data['purpose_visit_id'])
        except Purpose_Visit.DoesNotExist:
            raise serializers.ValidationError({"purpose_visit_id": "Invalid session type."})

        Visitor_LogBook.objects.create(
            vl_fullname=validated_data['fullName'],
            vl_program=validated_data.get('program', ''),
            vl_description=validated_data.get('description', ''),
            pv_id=purpose_visit
        )