import React, { memo } from 'react'
import {View,TextInput,StyleSheet} from 'react-native'
import { useTranslation } from 'react-i18next'

import { Icon } from 'react-native-elements'
import {colors} from "../global/styles"

const SearchComponent = ({ query, onChangeQuery, onSubmit }) => {
    const { t } = useTranslation();
    return(
        <View style={styles.container}>
            <View style={styles.searchArea}>
                <Icon
                    name="search"
                    type="material"
                    size={24}
                    color={colors.grey2}
                    style={styles.icon}
                />
                <TextInput
                    style={styles.textInput}
                    placeholder={t('home.search_placeholder', 'Tìm món ăn...')}
                    placeholderTextColor={colors.grey3}
                    value={query}
                    onChangeText={onChangeQuery}
                    returnKeyType="search"
                    onSubmitEditing={() => {
                        if (onSubmit) {
                            onSubmit(query)
                        }
                    }}
                />

            </View>
        </View>
    )
}

export default memo(SearchComponent);

const styles = StyleSheet.create({
    container:{
        paddingHorizontal:16,
        paddingTop:16,
        paddingBottom:16
    },
    searchArea:{
        flexDirection:'row',
        alignItems:'center',
        backgroundColor:colors.grey5,
        borderRadius:12,
        paddingHorizontal:12,
        height:48,
        borderWidth:1,
        borderColor:colors.grey4,
    },
    icon:{
        marginRight:8,
    },
    textInput:{
        flex:1,
        fontSize:16,
        color:colors.grey1,
    },
})