import React from 'react'
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native'
import {colors, parameters} from "../global/styles"
import { MaterialCommunityIcons } from '@expo/vector-icons'

export default function Header({title, type = "arrow-left", navigation}){

    const handleBack = () => {
        if (navigation && navigation.canGoBack()) {
            navigation.goBack()
        }
    }

    return (
        <View style = {styles.header}>
            <View style={styles.headerContent}>
                <TouchableOpacity onPress={handleBack}>
                    <MaterialCommunityIcons 
                        name={type}
                        color={colors.headerText}
                        size={28}
                    />
                </TouchableOpacity>
                <Text style={styles.headerText}>{title}</Text>
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    header :{
        flexDirection:"row",
        backgroundColor: colors.buttons,
        height:parameters.headerHeight,
        alignItems:"center",
        paddingHorizontal:10
    },
    headerContent:{
        flexDirection:"row",
        alignItems:"center",
        marginTop:30
    },
    headerText:{
        color:colors.headerText,
        fontSize:22,
        fontWeight:"bold",
        marginLeft:10
    }
})